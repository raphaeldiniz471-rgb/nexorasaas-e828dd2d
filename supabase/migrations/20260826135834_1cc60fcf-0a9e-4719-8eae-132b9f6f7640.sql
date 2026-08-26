-- Corrige a resolução das funções de criptografia (pgcrypto vive no schema extensions)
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
BEGIN
  IF _ip_hash IS NULL OR length(_ip_hash) < 16 THEN
    RAISE EXCEPTION 'SIGNUP_IP_HASH_INVALID';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_ip_hash, 0));

  DELETE FROM public.signup_ip_claims
    WHERE consumed_at IS NULL AND expires_at <= now();

  v_count := public.signup_ip_count(_ip_hash);

  IF v_count >= 2 THEN
    INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, request_id, account_count)
    VALUES (_ip_hash, _device_hash, _route, 'blocked', 'IP_ACCOUNT_LIMIT', _request_id, v_count);
    RETURN jsonb_build_object('allowed', false, 'code', 'IP_ACCOUNT_LIMIT', 'count', v_count);
  END IF;

  IF _device_hash IS NOT NULL THEN
    SELECT count(*) INTO v_device_count
      FROM public.signup_ip_accounts
      WHERE device_hash = _device_hash AND status = 'active';
    IF v_device_count >= 2 THEN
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

CREATE OR REPLACE FUNCTION public.signup_ip_commit(_claim text, _user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_claim public.signup_ip_claims;
BEGIN
  SELECT * INTO v_claim FROM public.signup_ip_claims
    WHERE claim_hash = encode(extensions.digest(_claim, 'sha256'), 'hex')
    FOR UPDATE;

  IF v_claim.id IS NULL THEN
    RAISE EXCEPTION 'SIGNUP_IP_CLAIM_NOT_FOUND';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_claim.ip_hash, 0));

  UPDATE public.signup_ip_claims
    SET consumed_at = now(), user_id = _user_id
    WHERE id = v_claim.id AND consumed_at IS NULL;

  INSERT INTO public.signup_ip_accounts(ip_hash, device_hash, user_id, route, request_id)
  VALUES (v_claim.ip_hash, v_claim.device_hash, _user_id, v_claim.route, v_claim.request_id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, user_id, request_id, account_count)
  VALUES (v_claim.ip_hash, v_claim.device_hash, v_claim.route, 'created', _user_id, v_claim.request_id,
          public.signup_ip_count(v_claim.ip_hash));

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.signup_ip_release(_claim text, _reason text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_claim public.signup_ip_claims;
BEGIN
  SELECT * INTO v_claim FROM public.signup_ip_claims
    WHERE claim_hash = encode(extensions.digest(_claim, 'sha256'), 'hex') AND consumed_at IS NULL
    FOR UPDATE;
  IF v_claim.id IS NULL THEN RETURN; END IF;

  DELETE FROM public.signup_ip_claims WHERE id = v_claim.id;

  INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, request_id)
  VALUES (v_claim.ip_hash, v_claim.device_hash, v_claim.route, 'released', _reason, v_claim.request_id);
END;
$$;

REVOKE ALL ON FUNCTION public.signup_ip_reserve(text, text, text, text, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_ip_commit(text, uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_ip_release(text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signup_ip_reserve(text, text, text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.signup_ip_commit(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.signup_ip_release(text, text) TO service_role;
