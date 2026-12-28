-- 1) Fechar execução anônima de funções internas (deny by default)
REVOKE EXECUTE ON FUNCTION public.affiliate_balance(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.current_affiliate_id() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_affiliate_owner(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_org_member(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_saas_user_member(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_tenant_admin(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_tenant_member(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.nexora_is_unlimited(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.orbita_is_admin(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.orbita_is_member(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.ensure_account_identity() FROM anon, PUBLIC;

GRANT EXECUTE ON FUNCTION public.affiliate_balance(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_affiliate_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_affiliate_owner(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_saas_user_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_tenant_admin(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_tenant_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.nexora_is_unlimited(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.orbita_is_admin(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.orbita_is_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_account_identity() TO authenticated, service_role;

-- 2) Funções de escrita interna: somente servidor
REVOKE EXECUTE ON FUNCTION public.saas_seed_default_roles(uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_project_spec_version(uuid, uuid) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.saas_seed_default_roles(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_project_spec_version(uuid, uuid) TO service_role;

-- 3) Auditoria de segurança
CREATE TABLE IF NOT EXISTS public.security_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  event text NOT NULL,
  resource text,
  resource_id text,
  outcome text NOT NULL DEFAULT 'allowed',
  severity text NOT NULL DEFAULT 'info',
  ip_masked text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.security_audit_log TO authenticated;
GRANT ALL ON public.security_audit_log TO service_role;
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sec audit own read" ON public.security_audit_log;
CREATE POLICY "sec audit own read" ON public.security_audit_log
  FOR SELECT TO authenticated
  USING (actor_id = auth.uid() OR public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS security_audit_log_actor_idx ON public.security_audit_log(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS security_audit_log_event_idx ON public.security_audit_log(event, created_at DESC);

-- 4) Rate limiting genérico server-side
CREATE TABLE IF NOT EXISTS public.nexora_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  bucket text NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subject, bucket)
);

GRANT ALL ON public.nexora_rate_limits TO service_role;
ALTER TABLE public.nexora_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.nexora_rate_limit_hit(
  _subject text, _bucket text, _max integer DEFAULT 30, _window_seconds integer DEFAULT 60
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_count integer; v_started timestamptz;
BEGIN
  INSERT INTO public.nexora_rate_limits(subject, bucket, request_count, window_started_at, updated_at)
  VALUES (_subject, _bucket, 1, now(), now())
  ON CONFLICT (subject, bucket) DO UPDATE SET
    request_count = CASE WHEN nexora_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds)
                         THEN 1 ELSE nexora_rate_limits.request_count + 1 END,
    window_started_at = CASE WHEN nexora_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds)
                         THEN now() ELSE nexora_rate_limits.window_started_at END,
    updated_at = now()
  RETURNING request_count, window_started_at INTO v_count, v_started;

  RETURN jsonb_build_object(
    'allowed', v_count <= _max,
    'count', v_count,
    'max', _max,
    'retry_after_seconds', GREATEST(0, _window_seconds - EXTRACT(EPOCH FROM (now() - v_started))::int)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.nexora_rate_limit_hit(text, text, integer, integer) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.nexora_rate_limit_hit(text, text, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.log_security_audit(
  _actor uuid, _event text, _resource text, _resource_id text, _outcome text, _severity text, _ip_masked text, _details jsonb
) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  INSERT INTO public.security_audit_log(actor_id, event, resource, resource_id, outcome, severity, ip_masked, details)
  VALUES (_actor, _event, _resource, _resource_id, COALESCE(_outcome,'allowed'), COALESCE(_severity,'info'), _ip_masked, COALESCE(_details,'{}'::jsonb));
$$;

REVOKE EXECUTE ON FUNCTION public.log_security_audit(uuid, text, text, text, text, text, text, jsonb) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_security_audit(uuid, text, text, text, text, text, text, jsonb) TO service_role;