CREATE OR REPLACE FUNCTION public.signup_ip_reserve(
  _ip_hash text,
  _route text,
  _device_hash text DEFAULT NULL,
  _request_id text DEFAULT NULL,
  _ttl_seconds integer DEFAULT 300
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_count int;
  v_device_count int;
  v_token text;
  v_max int := 5;
BEGIN
  IF _ip_hash IS NULL OR length(_ip_hash) < 16 THEN
    RAISE EXCEPTION 'SIGNUP_IP_HASH_INVALID';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_ip_hash, 0));

  DELETE FROM public.signup_ip_claims
    WHERE consumed_at IS NULL AND expires_at <= now();

  v_count := public.signup_ip_count(_ip_hash);

  IF v_count >= v_max THEN
    INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, request_id, account_count)
    VALUES (_ip_hash, _device_hash, _route, 'blocked', 'IP_ACCOUNT_LIMIT', _request_id, v_count);
    RETURN jsonb_build_object('allowed', false, 'code', 'IP_ACCOUNT_LIMIT', 'count', v_count);
  END IF;

  IF _device_hash IS NOT NULL THEN
    SELECT count(*) INTO v_device_count
      FROM public.signup_ip_accounts
      WHERE device_hash = _device_hash AND status = 'active';
    IF v_device_count >= v_max THEN
      INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, request_id, account_count)
      VALUES (_ip_hash, _device_hash, _route, 'blocked', 'DEVICE_ACCOUNT_LIMIT', _request_id, v_device_count);
      RETURN jsonb_build_object('allowed', false, 'code', 'DEVICE_ACCOUNT_LIMIT', 'count', v_device_count);
    END IF;
  END IF;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  INSERT INTO public.signup_ip_claims(ip_hash, device_hash, claim_hash, route, request_id, expires_at)
  VALUES (_ip_hash, _device_hash, encode(extensions.digest(v_token, 'sha256'), 'hex'), _route, _request_id,
          now() + make_interval(secs => greatest(30, coalesce(_ttl_seconds, 300))));

  INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, request_id, account_count)
  VALUES (_ip_hash, _device_hash, _route, 'reserved', NULL, _request_id, v_count);

  RETURN jsonb_build_object('allowed', true, 'claim', v_token, 'count', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.signup_ip_enforce(
  _ip_hash text,
  _user_id uuid,
  _route text,
  _device_hash text DEFAULT NULL,
  _request_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
  v_max int := 5;
BEGIN
  IF _ip_hash IS NULL OR length(_ip_hash) < 16 THEN
    RAISE EXCEPTION 'SIGNUP_IP_HASH_INVALID';
  END IF;

  IF EXISTS (SELECT 1 FROM public.signup_ip_accounts WHERE user_id = _user_id AND status = 'active') THEN
    RETURN jsonb_build_object('allowed', true, 'code', 'ALREADY_BOUND');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_ip_hash, 0));

  DELETE FROM public.signup_ip_claims WHERE consumed_at IS NULL AND expires_at <= now();

  SELECT count(*) INTO v_count FROM public.signup_ip_accounts
    WHERE ip_hash = _ip_hash AND status = 'active' AND user_id <> _user_id;

  IF v_count >= v_max THEN
    INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, user_id, request_id, account_count)
    VALUES (_ip_hash, _device_hash, _route, 'blocked', 'IP_ACCOUNT_LIMIT', _user_id, _request_id, v_count);
    RETURN jsonb_build_object('allowed', false, 'code', 'IP_ACCOUNT_LIMIT', 'count', v_count);
  END IF;

  INSERT INTO public.signup_ip_accounts(ip_hash, device_hash, user_id, route, request_id)
  VALUES (_ip_hash, _device_hash, _user_id, _route, _request_id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, user_id, request_id, account_count)
  VALUES (_ip_hash, _device_hash, _route, 'created', _user_id, _request_id, v_count + 1);

  RETURN jsonb_build_object('allowed', true, 'code', 'BOUND', 'count', v_count + 1);
END;
$$;