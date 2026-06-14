REVOKE ALL ON TABLE public.payment_gateways FROM anon, authenticated;
GRANT ALL ON TABLE public.payment_gateways TO service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'nx_conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.nx_conversations;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'nx_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.nx_messages;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'nx_typing'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.nx_typing;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.nexora_admin_adjust(
  _admin_id uuid,
  _user_id uuid,
  _daily_delta integer,
  _bonus_delta integer,
  _reason text,
  _note text
)
RETURNS public.nexora_credits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row public.nexora_credits;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM _admin_id OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'NEXORA_NOT_ADMIN' USING ERRCODE = '42501';
  END IF;
  PERFORM public.nexora_ensure_daily(_user_id);
  UPDATE public.nexora_credits
     SET daily_balance = GREATEST(0, daily_balance + _daily_delta),
         bonus_balance = GREATEST(0, bonus_balance + _bonus_delta),
         updated_at = now()
   WHERE user_id = _user_id
  RETURNING * INTO v_row;
  INSERT INTO public.nexora_admin_actions(admin_id, target_user_id, action, daily_delta, bonus_delta, daily_after, bonus_after, reason, note)
  VALUES (_admin_id, _user_id, CASE WHEN (_daily_delta + _bonus_delta) >= 0 THEN 'grant' ELSE 'revoke' END,
          _daily_delta, _bonus_delta, v_row.daily_balance, v_row.bonus_balance, _reason, _note);
  IF _daily_delta <> 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description)
    VALUES (_user_id, _daily_delta, 'admin_adjust_daily', COALESCE(_reason, 'Ajuste admin (diário)'));
  END IF;
  IF _bonus_delta <> 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description)
    VALUES (_user_id, _bonus_delta, 'admin_adjust_bonus', COALESCE(_reason, 'Ajuste admin (bônus)'));
  END IF;
  RETURN v_row;
END; $$;

CREATE OR REPLACE FUNCTION public.nexora_admin_set_balance(
  _admin_id uuid,
  _user_id uuid,
  _daily integer,
  _bonus integer,
  _reason text,
  _note text
)
RETURNS public.nexora_credits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row public.nexora_credits; v_dd integer; v_bd integer;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM _admin_id OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'NEXORA_NOT_ADMIN' USING ERRCODE = '42501';
  END IF;
  PERFORM public.nexora_ensure_daily(_user_id);
  SELECT GREATEST(0, _daily) - daily_balance, GREATEST(0, _bonus) - bonus_balance
    INTO v_dd, v_bd FROM public.nexora_credits WHERE user_id = _user_id;
  UPDATE public.nexora_credits
     SET daily_balance = GREATEST(0, _daily), bonus_balance = GREATEST(0, _bonus), updated_at = now()
   WHERE user_id = _user_id RETURNING * INTO v_row;
  INSERT INTO public.nexora_admin_actions(admin_id, target_user_id, action, daily_delta, bonus_delta, daily_after, bonus_after, reason, note)
  VALUES (_admin_id, _user_id, 'set_balance', v_dd, v_bd, v_row.daily_balance, v_row.bonus_balance, _reason, _note);
  IF v_dd <> 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description)
    VALUES (_user_id, v_dd, 'admin_set_daily', COALESCE(_reason, 'Saldo diário redefinido pelo admin'));
  END IF;
  IF v_bd <> 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description)
    VALUES (_user_id, v_bd, 'admin_set_bonus', COALESCE(_reason, 'Saldo bônus redefinido pelo admin'));
  END IF;
  RETURN v_row;
END; $$;

REVOKE ALL ON FUNCTION public.nexora_admin_adjust(uuid, uuid, integer, integer, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nexora_admin_set_balance(uuid, uuid, integer, integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_admin_adjust(uuid, uuid, integer, integer, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_admin_set_balance(uuid, uuid, integer, integer, text, text) TO authenticated;