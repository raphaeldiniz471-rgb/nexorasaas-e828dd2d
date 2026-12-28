-- ============ PLANOS ============
INSERT INTO public.plans (slug, name, price_cents, status, features, limits)
VALUES
  ('free', 'Free', 0, 'active',
   '["1 página publicada","Até 3 projetos","Até 10 tarefas","10 mensagens/dia na Assistente Nexora","10 Créditos Nexora/dia","Templates básicos","Hospedagem Nexora"]'::jsonb,
   '{"pages":1,"projects":3,"tasks":10,"messages":10}'::jsonb),
  ('pro', 'Nexora Pro', 2990, 'active',
   '["Todos os recursos Pro","Criador de projetos com IA","AI Builder completo","Páginas e projetos ilimitados","Assistente Nexora ilimitada","20 Créditos Nexora/dia","Ferramentas avançadas de edição","Publicação com domínio personalizado","Remoção da marca Nexora","Templates premium","Central de pagamentos completa","Agenda completa","Prioridade em novas funcionalidades"]'::jsonb,
   '{"pages":-1,"projects":-1,"tasks":-1,"messages":-1}'::jsonb)
ON CONFLICT (slug) DO UPDATE
  SET name = EXCLUDED.name, price_cents = EXCLUDED.price_cents,
      features = EXCLUDED.features, limits = EXCLUDED.limits, updated_at = now();

-- ============ PERFIL ============
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS has_seen_trial_offer boolean NOT NULL DEFAULT false;

-- ============ SUBSCRIPTIONS ============
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_slug text NOT NULL DEFAULT 'pro',
  provider text NOT NULL DEFAULT 'mercadopago',
  provider_subscription_id text,
  provider_customer_id text,
  status text NOT NULL DEFAULT 'incomplete'
    CHECK (status IN ('incomplete','trialing','active','past_due','payment_failed','unpaid','canceled','expired')),
  amount_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'BRL',
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  canceled_at timestamptz,
  terms_version text,
  terms_accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_sub_uidx
  ON public.subscriptions (provider, provider_subscription_id)
  WHERE provider_subscription_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS subscriptions_user_idx ON public.subscriptions (user_id, created_at DESC);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscriptions_select_own" ON public.subscriptions FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));
CREATE TRIGGER touch_subscriptions BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ PAYMENTS ============
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  provider text NOT NULL DEFAULT 'mercadopago',
  provider_payment_id text,
  provider_customer_id text,
  invoice_id text,
  description text,
  amount_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid','failed','refunded','canceled')),
  payment_type text NOT NULL DEFAULT 'credit_card',
  paid_at timestamptz,
  failed_at timestamptz,
  failure_reason_safe text,
  metadata_safe jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS payments_provider_payment_uidx
  ON public.payments (provider, provider_payment_id)
  WHERE provider_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS payments_user_idx ON public.payments (user_id, created_at DESC);
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payments_select_own" ON public.payments FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));
CREATE TRIGGER touch_payments BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ PAYMENT METHODS (SEGURO) ============
CREATE TABLE IF NOT EXISTS public.payment_methods_safe (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'mercadopago',
  provider_payment_method_id text NOT NULL,
  provider_customer_id text,
  method_type text NOT NULL DEFAULT 'credit_card' CHECK (method_type = 'credit_card'),
  brand text,
  last4 text CHECK (last4 IS NULL OR last4 ~ '^[0-9]{4}$'),
  holder_name_masked text,
  exp_month smallint,
  exp_year smallint,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','failed')),
  is_default boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_methods_safe_user_idx ON public.payment_methods_safe (user_id, created_at DESC);
GRANT SELECT ON public.payment_methods_safe TO authenticated;
GRANT ALL ON public.payment_methods_safe TO service_role;
ALTER TABLE public.payment_methods_safe ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payment_methods_safe_select_own" ON public.payment_methods_safe FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE TRIGGER touch_payment_methods_safe BEFORE UPDATE ON public.payment_methods_safe
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ WEBHOOK EVENTS (IDEMPOTÊNCIA) ============
CREATE TABLE IF NOT EXISTS public.billing_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  event_type text,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  payload_safe jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed boolean NOT NULL DEFAULT false,
  processed_at timestamptz,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS billing_webhook_events_uidx
  ON public.billing_webhook_events (provider, provider_event_id);
GRANT ALL ON public.billing_webhook_events TO service_role;
ALTER TABLE public.billing_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "billing_webhook_events_admin_read" ON public.billing_webhook_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));

-- ============ ELEGIBILIDADE DO TRIAL ============
CREATE TABLE IF NOT EXISTS public.trial_eligibility (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  eligible boolean NOT NULL DEFAULT true,
  reason text,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  trial_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trial_eligibility TO authenticated;
GRANT ALL ON public.trial_eligibility TO service_role;
ALTER TABLE public.trial_eligibility ENABLE ROW LEVEL SECURITY;
CREATE POLICY "trial_eligibility_select_own" ON public.trial_eligibility FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE TRIGGER touch_trial_eligibility BEFORE UPDATE ON public.trial_eligibility
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ ACEITE DE TERMOS ============
CREATE TABLE IF NOT EXISTS public.terms_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version text NOT NULL,
  context text NOT NULL DEFAULT 'trial_signup',
  accepted_at timestamptz NOT NULL DEFAULT now(),
  metadata_safe jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS terms_acceptances_user_idx ON public.terms_acceptances (user_id, accepted_at DESC);
GRANT SELECT ON public.terms_acceptances TO authenticated;
GRANT ALL ON public.terms_acceptances TO service_role;
ALTER TABLE public.terms_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "terms_acceptances_select_own" ON public.terms_acceptances FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============ NOVO USUÁRIO: SEM TRIAL AUTOMÁTICO ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
begin
  insert into public.profiles (id, full_name, avatar_url, plan, plan_source, trial_status, trial_used)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    'free', 'free', 'none', false
  )
  on conflict (id) do nothing;

  insert into public.trial_eligibility (user_id, eligible)
  values (new.id, true)
  on conflict (user_id) do nothing;

  insert into public.billing_events(user_id, event, plan_before, plan_after, trial_status, metadata)
  values (new.id, 'account_created', 'free', 'free', 'none', jsonb_build_object('source','signup'));

  return new;
end;
$$;

-- ============ ATIVAÇÃO DO TRIAL (SOMENTE SERVIDOR, COM CARTÃO) ============
CREATE OR REPLACE FUNCTION public.nexora_activate_trial(
  _user_id uuid,
  _subscription_id uuid,
  _days integer DEFAULT 15
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_elig public.trial_eligibility;
  v_ends timestamptz;
  v_start timestamptz := now();
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('nexora_trial:' || _user_id::text));

  SELECT * INTO v_elig FROM public.trial_eligibility WHERE user_id = _user_id FOR UPDATE;
  IF v_elig.user_id IS NULL THEN
    INSERT INTO public.trial_eligibility (user_id, eligible) VALUES (_user_id, true)
    RETURNING * INTO v_elig;
  END IF;

  IF v_elig.eligible = false OR v_elig.trial_used_at IS NOT NULL THEN
    RAISE EXCEPTION 'TRIAL_NOT_ELIGIBLE' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id
             AND (p.trial_used = true OR p.subscription_status = 'active')) THEN
    RAISE EXCEPTION 'TRIAL_NOT_ELIGIBLE' USING ERRCODE = 'P0001';
  END IF;

  v_ends := v_start + make_interval(days => GREATEST(1, _days));

  UPDATE public.profiles
     SET trial_started_at = v_start,
         trial_ends_at = v_ends,
         trial_status = 'active',
         trial_used = true,
         plan = 'pro',
         plan_source = 'trial'
   WHERE id = _user_id;

  UPDATE public.trial_eligibility
     SET eligible = false, reason = 'trial_used',
         trial_started_at = v_start, trial_ends_at = v_ends, trial_used_at = v_start
   WHERE user_id = _user_id;

  UPDATE public.subscriptions
     SET status = 'trialing',
         trial_started_at = v_start,
         trial_ends_at = v_ends,
         current_period_start = v_start,
         current_period_end = v_ends
   WHERE id = _subscription_id AND user_id = _user_id;

  PERFORM public.log_billing_event(_user_id, 'trial_started', 'free', 'pro', 'active',
    jsonb_build_object('trial_ends_at', v_ends, 'subscription_id', _subscription_id));

  RETURN jsonb_build_object('trial_started_at', v_start, 'trial_ends_at', v_ends, 'days', _days);
END;
$$;
REVOKE ALL ON FUNCTION public.nexora_activate_trial(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_activate_trial(uuid, uuid, integer) TO service_role;

-- ============ LEGADO: trial sem cartão desativado ============
CREATE OR REPLACE FUNCTION public.start_pro_trial(_user_id uuid)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row public.profiles;
BEGIN
  -- Trial agora exige cartão de crédito: esta função não concede mais acesso.
  SELECT * INTO v_row FROM public.profiles WHERE id = _user_id;
  RETURN v_row;
END;
$$;