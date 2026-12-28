-- 1) Colunas de trial/billing no profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS trial_used boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS plan_source text NOT NULL DEFAULT 'free';

CREATE INDEX IF NOT EXISTS profiles_trial_status_idx ON public.profiles(trial_status, trial_ends_at);
CREATE INDEX IF NOT EXISTS profiles_plan_idx ON public.profiles(plan, subscription_status);

-- 2) Auditoria de billing
CREATE TABLE IF NOT EXISTS public.billing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event text NOT NULL,
  plan_before text,
  plan_after text,
  trial_status text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.billing_events TO authenticated;
GRANT ALL ON public.billing_events TO service_role;

ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "billing_events_select_own" ON public.billing_events;
CREATE POLICY "billing_events_select_own" ON public.billing_events
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE INDEX IF NOT EXISTS billing_events_user_idx ON public.billing_events(user_id, created_at DESC);

-- 3) Log helper
CREATE OR REPLACE FUNCTION public.log_billing_event(_user_id uuid, _event text, _plan_before text, _plan_after text, _trial_status text, _metadata jsonb)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.billing_events(user_id, event, plan_before, plan_after, trial_status, metadata)
  VALUES (_user_id, _event, _plan_before, _plan_after, _trial_status, COALESCE(_metadata, '{}'::jsonb));
$$;

-- 4) Início de trial idempotente e à prova de concorrência
CREATE OR REPLACE FUNCTION public.start_pro_trial(_user_id uuid)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row public.profiles;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('nexora_trial:' || _user_id::text));

  SELECT * INTO v_row FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- já usou o trial, ou já é pago: nada a fazer
  IF v_row.trial_used OR v_row.trial_started_at IS NOT NULL OR v_row.subscription_status = 'active' THEN
    RETURN v_row;
  END IF;

  UPDATE public.profiles
     SET trial_started_at = now(),
         trial_ends_at = now() + interval '14 days',
         trial_status = 'active',
         trial_used = true,
         plan = 'pro',
         plan_source = 'trial',
         subscription_status = COALESCE(NULLIF(subscription_status, ''), 'none')
   WHERE id = _user_id
  RETURNING * INTO v_row;

  PERFORM public.log_billing_event(_user_id, 'trial_started', 'free', 'pro', 'active',
    jsonb_build_object('trial_ends_at', v_row.trial_ends_at));

  RETURN v_row;
END;
$$;

-- 5) Sincronização/expiração server-side (fonte da verdade)
CREATE OR REPLACE FUNCTION public.sync_billing_state(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row public.profiles;
BEGIN
  SELECT * INTO v_row FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- assinatura paga sempre prevalece
  IF v_row.subscription_status = 'active' THEN
    IF v_row.plan <> 'pro' OR v_row.plan_source <> 'paid' OR v_row.trial_status = 'active' THEN
      UPDATE public.profiles
         SET plan = 'pro', plan_source = 'paid',
             trial_status = CASE WHEN trial_status = 'active' THEN 'converted' ELSE trial_status END
       WHERE id = _user_id RETURNING * INTO v_row;
      PERFORM public.log_billing_event(_user_id, 'converted_to_paid', 'pro', 'pro', v_row.trial_status, '{}'::jsonb);
    END IF;
  ELSIF v_row.trial_status = 'active' AND v_row.trial_ends_at IS NOT NULL AND v_row.trial_ends_at <= now() THEN
    UPDATE public.profiles
       SET trial_status = 'expired', plan = 'free', plan_source = 'free'
     WHERE id = _user_id RETURNING * INTO v_row;
    PERFORM public.log_billing_event(_user_id, 'trial_expired', 'pro', 'free', 'expired', '{}'::jsonb);
  ELSIF v_row.trial_status <> 'active' AND v_row.plan = 'pro' AND v_row.plan_source = 'trial' THEN
    UPDATE public.profiles SET plan = 'free', plan_source = 'free' WHERE id = _user_id RETURNING * INTO v_row;
    PERFORM public.log_billing_event(_user_id, 'downgraded_to_free', 'pro', 'free', v_row.trial_status, '{}'::jsonb);
  END IF;

  RETURN jsonb_build_object(
    'user_id', _user_id,
    'plan', v_row.plan,
    'plan_source', v_row.plan_source,
    'trial_status', v_row.trial_status,
    'trial_started_at', v_row.trial_started_at,
    'trial_ends_at', v_row.trial_ends_at,
    'trial_used', v_row.trial_used,
    'subscription_status', v_row.subscription_status,
    'server_time', now(),
    'is_pro', (v_row.plan = 'pro'),
    'days_left', CASE WHEN v_row.trial_status = 'active' AND v_row.trial_ends_at IS NOT NULL
                      THEN GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_row.trial_ends_at - now())) / 86400.0))::int
                      ELSE 0 END
  );
END;
$$;

-- 6) Plano efetivo (usado por qualquer verificação de entitlement)
CREATE OR REPLACE FUNCTION public.nexora_effective_plan(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.nexora_is_unlimited(_user_id) THEN 'pro'
    WHEN p.subscription_status = 'active' THEN 'pro'
    WHEN p.trial_status = 'active' AND p.trial_ends_at > now() THEN 'pro'
    ELSE 'free'
  END
  FROM public.profiles p WHERE p.id = _user_id;
$$;

-- 7) Expiração em lote (cron/manutenção)
CREATE OR REPLACE FUNCTION public.expire_due_trials()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_id uuid; v_count int := 0;
BEGIN
  FOR v_id IN
    SELECT id FROM public.profiles
     WHERE trial_status = 'active' AND trial_ends_at IS NOT NULL AND trial_ends_at <= now()
       AND subscription_status <> 'active'
     LIMIT 5000
  LOOP
    PERFORM public.sync_billing_state(v_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

-- 8) Trial automático no cadastro
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
begin
  insert into public.profiles (id, full_name, avatar_url, plan, plan_source, trial_started_at, trial_ends_at, trial_status, trial_used)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    'pro', 'trial', now(), now() + interval '14 days', 'active', true
  )
  on conflict (id) do nothing;

  insert into public.billing_events(user_id, event, plan_before, plan_after, trial_status, metadata)
  values (new.id, 'trial_started', 'free', 'pro', 'active', jsonb_build_object('source','signup'));

  return new;
end;
$$;

-- 9) Blindagem: cliente não altera campos críticos de billing
CREATE OR REPLACE FUNCTION public.profiles_block_plan_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' OR auth.uid() IS NULL OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;
  IF NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.pro_bonus_granted_at IS DISTINCT FROM OLD.pro_bonus_granted_at
     OR NEW.trial_started_at IS DISTINCT FROM OLD.trial_started_at
     OR NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
     OR NEW.trial_status IS DISTINCT FROM OLD.trial_status
     OR NEW.trial_used IS DISTINCT FROM OLD.trial_used
     OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
     OR NEW.plan_source IS DISTINCT FROM OLD.plan_source THEN
    RAISE EXCEPTION 'PROFILES_PLAN_READONLY_FROM_CLIENT: alterações de plano/trial só podem ser feitas pelo servidor.';
  END IF;
  RETURN NEW;
END;
$$;

-- 10) Backfill: usuários existentes sem trial permanecem free (trial_used = true, sem trial retroativo)
UPDATE public.profiles
   SET trial_used = true, trial_status = 'none',
       plan_source = CASE WHEN plan = 'pro' THEN 'paid' ELSE 'free' END,
       subscription_status = CASE WHEN plan = 'pro' THEN 'active' ELSE 'none' END
 WHERE trial_started_at IS NULL;