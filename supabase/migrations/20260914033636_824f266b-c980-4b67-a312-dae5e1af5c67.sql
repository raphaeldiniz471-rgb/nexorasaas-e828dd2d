
CREATE OR REPLACE FUNCTION public.credit_wallet_ensure(_user_id uuid)
 RETURNS nexora_credits
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _plan text; _cycle text; _amount int; _expires timestamptz; _grant_id uuid;
  _local timestamp; _row public.nexora_credits; _is_pro boolean;
BEGIN
  INSERT INTO public.nexora_credits (user_id) VALUES (_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT public.nexora_effective_plan(_user_id) INTO _plan;
  _is_pro := COALESCE(_plan,'free') <> 'free';
  _local := (now() AT TIME ZONE 'America/Sao_Paulo');

  IF _is_pro THEN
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
  VALUES (_user_id,'free',_amount,_amount,_cycle,_expires, CASE WHEN _is_pro THEN 'pro_monthly_grant' ELSE 'free_daily_grant' END)
  ON CONFLICT (user_id, source, cycle_key) WHERE cycle_key IS NOT NULL DO NOTHING
  RETURNING id INTO _grant_id;

  IF _grant_id IS NOT NULL THEN
    INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description, entry_type, free_delta, reason, metadata)
    VALUES (_user_id, _amount, 'grant',
            CASE WHEN _is_pro THEN 'Créditos Pro do mês' ELSE 'Créditos gratuitos do dia' END,
            'GRANT', _amount, _cycle, jsonb_build_object('cycle',_cycle,'plan',COALESCE(_plan,'free')));
  END IF;

  UPDATE public.nexora_credits
     SET daily_reset_at=_expires,
         free_cycle_key = CASE WHEN _is_pro THEN free_cycle_key ELSE _cycle END,
         paid_cycle_key = CASE WHEN _is_pro THEN _cycle ELSE paid_cycle_key END
   WHERE user_id=_user_id;

  _row := public.credit_wallet_sync(_user_id);
  RETURN _row;
END $function$;

CREATE OR REPLACE FUNCTION public.credit_grant_purchase(_user_id uuid, _amount integer, _external_ref text, _description text DEFAULT 'Compra de créditos'::text, _metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _grant_id uuid;
BEGIN
  IF _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'code','INVALID_AMOUNT');
  END IF;
  PERFORM public.credit_wallet_ensure(_user_id);
  INSERT INTO public.credit_grants (user_id, source, amount, remaining, external_ref, reason, metadata)
  VALUES (_user_id,'purchased',_amount,_amount,_external_ref,'purchase',COALESCE(_metadata,'{}'::jsonb))
  ON CONFLICT (source, external_ref) WHERE external_ref IS NOT NULL DO NOTHING
  RETURNING id INTO _grant_id;

  IF _grant_id IS NULL THEN
    PERFORM public.credit_wallet_sync(_user_id);
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'granted', 0);
  END IF;

  INSERT INTO public.nexora_credit_ledger (user_id, delta, kind, description,
    entry_type, purchased_delta, external_ref, reason, metadata)
  VALUES (_user_id, _amount, 'purchase', _description, 'PURCHASE', _amount, _external_ref, 'purchase', COALESCE(_metadata,'{}'::jsonb));

  PERFORM public.credit_wallet_sync(_user_id);
  RETURN jsonb_build_object('ok', true, 'granted', _amount, 'grantId', _grant_id);
END $function$;

GRANT SELECT ON public.credit_grants TO authenticated;
GRANT ALL ON public.credit_grants TO service_role;
GRANT SELECT ON public.credit_operations TO authenticated;
GRANT ALL ON public.credit_operations TO service_role;
GRANT SELECT ON public.credit_operation_types TO authenticated;
GRANT ALL ON public.credit_operation_types TO service_role;

DROP POLICY IF EXISTS "credit_grants_own_read" ON public.credit_grants;
CREATE POLICY "credit_grants_own_read" ON public.credit_grants
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "credit_operations_own_read" ON public.credit_operations;
CREATE POLICY "credit_operations_own_read" ON public.credit_operations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "credit_operation_types_read" ON public.credit_operation_types;
CREATE POLICY "credit_operation_types_read" ON public.credit_operation_types
  FOR SELECT TO authenticated USING (true);
