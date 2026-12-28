CREATE TABLE public.ai_builder_rate_limits (
  user_id uuid PRIMARY KEY,
  request_count integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_builder_rate_limits TO service_role;
ALTER TABLE public.ai_builder_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ai_builder_check_rate_limit(_user_id uuid, _max_requests integer DEFAULT 5, _window_seconds integer DEFAULT 60)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
  INSERT INTO public.ai_builder_rate_limits(user_id, request_count, window_started_at)
  VALUES (_user_id, 1, now())
  ON CONFLICT (user_id) DO UPDATE SET
    request_count = CASE WHEN ai_builder_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN 1 ELSE ai_builder_rate_limits.request_count + 1 END,
    window_started_at = CASE WHEN ai_builder_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN now() ELSE ai_builder_rate_limits.window_started_at END
  RETURNING request_count INTO v_count;
  IF v_count > _max_requests THEN RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED' USING ERRCODE = 'P0001'; END IF;
END; $$;
REVOKE EXECUTE ON FUNCTION public.ai_builder_check_rate_limit(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_builder_check_rate_limit(uuid, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.ai_builder_reserve_credits(_user_id uuid, _amount integer, _project_id uuid, _description text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.nexora_credits; v_daily integer; v_bonus integer;
BEGIN
  PERFORM public.nexora_ensure_daily(_user_id);
  SELECT * INTO v_row FROM public.nexora_credits WHERE user_id = _user_id FOR UPDATE;
  IF _amount <= 0 OR (v_row.daily_balance + v_row.bonus_balance) < _amount THEN RAISE EXCEPTION 'NEXORA_NO_CREDITS' USING ERRCODE = 'P0001'; END IF;
  v_daily := LEAST(v_row.daily_balance, _amount);
  v_bonus := _amount - v_daily;
  UPDATE public.nexora_credits SET daily_balance = daily_balance - v_daily, bonus_balance = bonus_balance - v_bonus, updated_at = now() WHERE user_id = _user_id;
  IF v_daily > 0 THEN INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description, project_id) VALUES (_user_id, -v_daily, 'ai_builder_reserve_daily', _description, _project_id); END IF;
  IF v_bonus > 0 THEN INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description, project_id) VALUES (_user_id, -v_bonus, 'ai_builder_reserve_bonus', _description, _project_id); END IF;
END; $$;
REVOKE EXECUTE ON FUNCTION public.ai_builder_reserve_credits(uuid, integer, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_builder_reserve_credits(uuid, integer, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.ai_builder_refund_credits(_user_id uuid, _amount integer, _project_id uuid, _description text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _amount <= 0 THEN RETURN; END IF;
  PERFORM public.nexora_ensure_daily(_user_id);
  UPDATE public.nexora_credits SET bonus_balance = bonus_balance + _amount, updated_at = now() WHERE user_id = _user_id;
  INSERT INTO public.nexora_credit_ledger(user_id, delta, kind, description, project_id) VALUES (_user_id, _amount, 'ai_builder_refund', _description, _project_id);
END; $$;
REVOKE EXECUTE ON FUNCTION public.ai_builder_refund_credits(uuid, integer, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_builder_refund_credits(uuid, integer, uuid, text) TO service_role;