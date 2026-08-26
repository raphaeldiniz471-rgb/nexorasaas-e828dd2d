-- =====================================================================
-- NEXORA — IP ACCOUNT LIMIT (máximo absoluto de 2 contas por IP)
-- Fonte da verdade: backend/database. Nada é confiado ao frontend.
-- =====================================================================

CREATE TABLE public.signup_ip_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text NOT NULL,
  device_hash text,
  user_id uuid NOT NULL UNIQUE,
  route text NOT NULL DEFAULT 'unknown',
  request_id text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX signup_ip_accounts_ip_idx ON public.signup_ip_accounts (ip_hash) WHERE status = 'active';
CREATE INDEX signup_ip_accounts_device_idx ON public.signup_ip_accounts (device_hash) WHERE status = 'active';

GRANT ALL ON public.signup_ip_accounts TO service_role;
ALTER TABLE public.signup_ip_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ip accounts owner read" ON public.signup_ip_accounts
  FOR SELECT TO authenticated USING (public.is_owner(auth.uid()));

CREATE TABLE public.signup_ip_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text NOT NULL,
  device_hash text,
  claim_hash text NOT NULL UNIQUE,
  route text NOT NULL DEFAULT 'unknown',
  request_id text,
  user_id uuid,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX signup_ip_claims_ip_idx ON public.signup_ip_claims (ip_hash) WHERE consumed_at IS NULL;

GRANT ALL ON public.signup_ip_claims TO service_role;
ALTER TABLE public.signup_ip_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ip claims owner read" ON public.signup_ip_claims
  FOR SELECT TO authenticated USING (public.is_owner(auth.uid()));

CREATE TABLE public.signup_ip_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text NOT NULL,
  device_hash text,
  route text NOT NULL DEFAULT 'unknown',
  result text NOT NULL,
  reason text,
  user_id uuid,
  request_id text,
  account_count integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX signup_ip_audit_ip_idx ON public.signup_ip_audit (ip_hash, created_at DESC);

GRANT ALL ON public.signup_ip_audit TO service_role;
ALTER TABLE public.signup_ip_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ip audit owner read" ON public.signup_ip_audit
  FOR SELECT TO authenticated USING (public.is_owner(auth.uid()));

CREATE TRIGGER signup_ip_accounts_touch
  BEFORE UPDATE ON public.signup_ip_accounts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Contagem atômica (sempre chamada sob advisory lock do ip_hash)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.signup_ip_count(_ip_hash text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (SELECT count(*) FROM public.signup_ip_accounts
      WHERE ip_hash = _ip_hash AND status = 'active')::int
  + (SELECT count(*) FROM public.signup_ip_claims
      WHERE ip_hash = _ip_hash AND consumed_at IS NULL AND expires_at > now())::int
$$;

-- ---------------------------------------------------------------------
-- RESERVA: verifica o limite e cria uma reserva antes de criar a conta
-- ---------------------------------------------------------------------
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
SET search_path = public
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

  v_token := encode(gen_random_bytes(32), 'hex');

  INSERT INTO public.signup_ip_claims(ip_hash, device_hash, claim_hash, route, request_id, expires_at)
  VALUES (_ip_hash, _device_hash, encode(digest(v_token, 'sha256'), 'hex'), _route, _request_id,
          now() + make_interval(secs => greatest(30, coalesce(_ttl_seconds, 300))));

  INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, request_id, account_count)
  VALUES (_ip_hash, _device_hash, _route, 'reserved', NULL, _request_id, v_count);

  RETURN jsonb_build_object('allowed', true, 'claim', v_token, 'count', v_count);
END;
$$;

-- ---------------------------------------------------------------------
-- COMMIT: liga a reserva à conta efetivamente criada
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.signup_ip_commit(_claim text, _user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claim public.signup_ip_claims;
BEGIN
  SELECT * INTO v_claim FROM public.signup_ip_claims
    WHERE claim_hash = encode(digest(_claim, 'sha256'), 'hex')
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

-- ---------------------------------------------------------------------
-- RELEASE: devolve a reserva quando a criação da conta falha
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.signup_ip_release(_claim text, _reason text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claim public.signup_ip_claims;
BEGIN
  SELECT * INTO v_claim FROM public.signup_ip_claims
    WHERE claim_hash = encode(digest(_claim, 'sha256'), 'hex') AND consumed_at IS NULL
    FOR UPDATE;
  IF v_claim.id IS NULL THEN RETURN; END IF;

  DELETE FROM public.signup_ip_claims WHERE id = v_claim.id;

  INSERT INTO public.signup_ip_audit(ip_hash, device_hash, route, result, reason, request_id)
  VALUES (v_claim.ip_hash, v_claim.device_hash, v_claim.route, 'released', _reason, v_claim.request_id);
END;
$$;

-- ---------------------------------------------------------------------
-- ENFORCE: fluxos que criam a conta fora do nosso controle (OAuth, etc.)
-- Retorna allowed=false quando o IP já possui 2 contas — o chamador
-- deve remover a conta recém-criada e encerrar a sessão.
-- ---------------------------------------------------------------------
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

  IF v_count >= 2 THEN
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

-- ---------------------------------------------------------------------
-- Blindagem de permissões: só o servidor (service_role) executa
-- ---------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.signup_ip_count(text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_ip_reserve(text, text, text, text, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_ip_commit(text, uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_ip_release(text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.signup_ip_enforce(text, uuid, text, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signup_ip_count(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.signup_ip_reserve(text, text, text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.signup_ip_commit(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.signup_ip_release(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.signup_ip_enforce(text, uuid, text, text, text) TO service_role;
