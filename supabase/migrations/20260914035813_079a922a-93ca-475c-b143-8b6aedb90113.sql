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

  IF v_row.subscription_status = 'active' THEN
    IF v_row.plan NOT IN ('pro','pro_plus') OR v_row.plan_source <> 'paid' OR v_row.trial_status = 'active' THEN
      UPDATE public.profiles
         SET plan = CASE WHEN v_row.plan = 'pro_plus' THEN 'pro_plus' ELSE 'pro' END,
             plan_source = 'paid',
             trial_status = CASE WHEN trial_status = 'active' THEN 'converted' ELSE trial_status END
       WHERE id = _user_id RETURNING * INTO v_row;
      PERFORM public.log_billing_event(
        _user_id,
        'converted_to_paid',
        v_row.plan,
        v_row.plan,
        v_row.trial_status,
        '{}'::jsonb
      );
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
    'is_pro', (v_row.plan IN ('pro','pro_plus')),
    'is_pro_plus', (v_row.plan = 'pro_plus'),
    'days_left', CASE WHEN v_row.trial_status = 'active' AND v_row.trial_ends_at IS NOT NULL
                      THEN GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_row.trial_ends_at - now())) / 86400.0))::int
                      ELSE 0 END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.nexora_effective_plan(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.nexora_is_unlimited(_user_id) THEN CASE WHEN p.plan = 'pro_plus' THEN 'pro_plus' ELSE 'pro' END
    WHEN p.subscription_status = 'active' AND p.plan = 'pro_plus' THEN 'pro_plus'
    WHEN p.subscription_status = 'active' THEN 'pro'
    WHEN p.trial_status = 'active' AND p.trial_ends_at > now() THEN 'pro'
    ELSE 'free'
  END
  FROM public.profiles p WHERE p.id = _user_id;
$$;

CREATE OR REPLACE FUNCTION public.credit_wallet_ensure(_user_id uuid)
RETURNS public.nexora_credits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _plan text; _cycle text; _amount int; _expires timestamptz; _grant_id uuid;
  _local timestamp; _row public.nexora_credits;
BEGIN
  INSERT INTO public.nexora_credits (user_id) VALUES (_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT public.nexora_effective_plan(_user_id) INTO _plan;
  _local := (now() AT TIME ZONE 'America/Sao_Paulo');

  IF _plan = 'pro_plus' THEN
    _cycle := 'pro_plus:' || to_char(_local,'YYYY-MM');
    _amount := 3000;
    _expires := ((date_trunc('month', _local) + interval '1 month') AT TIME ZONE 'America/Sao_Paulo');
  ELSIF _plan = 'pro' THEN
    _cycle := 'pro:' || to_char(_local,'YYYY-MM');
    _amount := 1000;
    _expires := ((date_trunc('month', _local) + interval '1 month') AT TIME ZONE 'America/Sao_Paulo');
  ELSE
    _cycle := 'free:' || to_char(_local,'YYYY-MM-DD');
    _amount := 100;
    _expires := ((date_trunc('day', _local) + interval '1 day') AT TIME ZONE 'America/Sao_Paulo');
  END IF;

  UPDATE public.credit_grants SET remaining=0, updated_at=now()
   WHERE user_id=_user_id AND source='free' AND remaining > 0
     AND expires_at IS NOT NULL AND expires_at <= now();

  INSERT INTO public.credit_grants (user_id, source, amount, remaining, cycle_key, expires_at, reason)
  VALUES (
    _user_id,
    'free',
    _amount,
    _amount,
    _cycle,
    _expires,
    CASE WHEN _plan = 'pro_plus' THEN 'pro_plus_monthly_grant' WHEN _plan = 'pro' THEN 'pro_monthly_grant' ELSE 'free_daily_grant' END
  )
  ON CONFLICT (user_id, source, cycle_key) WHERE cycle_key IS NOT NULL DO NOTHING
  RETURNING id INTO _grant_id;

  IF _grant_id IS NOT NULL THEN
    INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description, entry_type, free_delta, reason, metadata)
    VALUES (
      _user_id,
      _amount,
      'grant',
      CASE WHEN _plan = 'pro_plus' THEN 'Créditos Pro+ do mês' WHEN _plan = 'pro' THEN 'Créditos Pro do mês' ELSE 'Créditos gratuitos do dia' END,
      'GRANT',
      _amount,
      _cycle,
      jsonb_build_object('cycle',_cycle,'plan',COALESCE(_plan,'free'))
    );
  END IF;

  UPDATE public.nexora_credits
     SET daily_reset_at=_expires,
         free_cycle_key = CASE WHEN _plan = 'free' THEN _cycle ELSE free_cycle_key END,
         paid_cycle_key = CASE WHEN _plan IN ('pro','pro_plus') THEN _cycle ELSE paid_cycle_key END
   WHERE user_id=_user_id;

  _row := public.credit_wallet_sync(_user_id);
  RETURN _row;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_billing_state(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_billing_state(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.nexora_effective_plan(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_effective_plan(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.credit_wallet_ensure(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet_ensure(uuid) TO service_role;