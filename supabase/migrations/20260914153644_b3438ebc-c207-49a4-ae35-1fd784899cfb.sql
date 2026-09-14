CREATE OR REPLACE FUNCTION public.credit_wallet_ensure(_user_id uuid)
 RETURNS nexora_credits
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _plan text; _cycle text; _amount int; _expires timestamptz; _grant_id uuid;
  _local timestamp; _row public.nexora_credits;
BEGIN
  INSERT INTO public.nexora_credits (user_id) VALUES (_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT public.nexora_effective_plan(_user_id) INTO _plan;
  _local := (now() AT TIME ZONE 'America/Sao_Paulo');

  -- Economia diária oficial: todos os planos renovam a cada dia.
  IF _plan = 'pro_plus' THEN
    _amount := 300;
  ELSIF _plan = 'pro' THEN
    _amount := 150;
  ELSE
    _amount := 50;
  END IF;
  _cycle := COALESCE(_plan,'free') || ':' || to_char(_local,'YYYY-MM-DD');
  _expires := ((date_trunc('day', _local) + interval '1 day') AT TIME ZONE 'America/Sao_Paulo');

  -- Créditos gratuitos do ciclo não acumulam.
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
    CASE WHEN _plan = 'pro_plus' THEN 'pro_plus_daily_grant' WHEN _plan = 'pro' THEN 'pro_daily_grant' ELSE 'free_daily_grant' END
  )
  ON CONFLICT (user_id, source, cycle_key) WHERE cycle_key IS NOT NULL DO NOTHING
  RETURNING id INTO _grant_id;

  IF _grant_id IS NOT NULL THEN
    INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description, entry_type, free_delta, reason, metadata)
    VALUES (
      _user_id,
      _amount,
      'grant',
      CASE WHEN _plan = 'pro_plus' THEN 'Créditos Pro+ do dia' WHEN _plan = 'pro' THEN 'Créditos Pro do dia' ELSE 'Créditos gratuitos do dia' END,
      'GRANT',
      _amount,
      _cycle,
      jsonb_build_object('cycle',_cycle,'plan',COALESCE(_plan,'free'),'period','day')
    );
  END IF;

  UPDATE public.nexora_credits
     SET daily_reset_at=_expires,
         free_cycle_key = _cycle,
         paid_cycle_key = CASE WHEN _plan IN ('pro','pro_plus') THEN _cycle ELSE paid_cycle_key END
   WHERE user_id=_user_id;

  _row := public.credit_wallet_sync(_user_id);
  RETURN _row;
END;
$function$;

-- Elimina a regra antiga de reset diário (10/20) mantendo compatibilidade da assinatura.
CREATE OR REPLACE FUNCTION public.nexora_ensure_daily(_user_id uuid)
 RETURNS nexora_credits
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public.credit_wallet_ensure(_user_id);
END; $function$;