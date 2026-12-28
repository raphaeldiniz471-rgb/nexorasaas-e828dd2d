CREATE OR REPLACE FUNCTION public.nexora_is_unlimited(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = _user_id
      AND lower(u.email) = 'raphaeldiniz471@gmail.com'
  ) OR EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = _user_id AND r.role = 'owner'
  );
$$;

GRANT EXECUTE ON FUNCTION public.nexora_is_unlimited(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nexora_consume_credits(_user_id uuid, _amount integer, _kind text, _description text, _project_id uuid)
 RETURNS nexora_credits
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.nexora_credits;
  v_from_daily int;
  v_from_bonus int;
BEGIN
  v_row := public.nexora_ensure_daily(_user_id);

  -- Dono/owner: uso ilimitado, nunca consome créditos.
  IF public.nexora_is_unlimited(_user_id) THEN
    RETURN v_row;
  END IF;

  IF (v_row.daily_balance + v_row.bonus_balance) < _amount THEN
    RAISE EXCEPTION 'NEXORA_NO_CREDITS' USING ERRCODE = 'P0001';
  END IF;
  v_from_daily := LEAST(v_row.daily_balance, _amount);
  v_from_bonus := _amount - v_from_daily;

  UPDATE public.nexora_credits
     SET daily_balance = daily_balance - v_from_daily,
         bonus_balance = bonus_balance - v_from_bonus,
         updated_at = now()
   WHERE user_id = _user_id
  RETURNING * INTO v_row;

  IF v_from_daily > 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description, project_id)
    VALUES (_user_id, -v_from_daily, COALESCE(_kind,'daily_consume'), _description, _project_id);
  END IF;
  IF v_from_bonus > 0 THEN
    INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description, project_id)
    VALUES (_user_id, -v_from_bonus, 'bonus_consume', _description, _project_id);
  END IF;

  RETURN v_row;
END; $function$;