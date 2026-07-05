
-- 1. Lock down admin SECURITY DEFINER functions (defense in depth; they already check role internally)
REVOKE EXECUTE ON FUNCTION public.nexora_admin_adjust(uuid,uuid,integer,integer,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_admin_adjust(uuid,uuid,integer,integer,text,text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.nexora_admin_set_balance(uuid,uuid,integer,integer,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_admin_set_balance(uuid,uuid,integer,integer,text,text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.nexora_grant_bonus(uuid,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_grant_bonus(uuid,integer,text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.ai_builder_reserve_credits(uuid,integer,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_builder_reserve_credits(uuid,integer,uuid,text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.ai_builder_refund_credits(uuid,integer,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_builder_refund_credits(uuid,integer,uuid,text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.record_learning_pattern(text,text,text,boolean,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_learning_pattern(text,text,text,boolean,jsonb) TO service_role;

-- 2. Security events table (owner-only read)
CREATE TABLE IF NOT EXISTS public.security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  target_user_id uuid,
  event text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  ip text,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.security_events TO authenticated;
GRANT ALL ON public.security_events TO service_role;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sec_events_owner_read" ON public.security_events;
CREATE POLICY "sec_events_owner_read" ON public.security_events
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role));
CREATE INDEX IF NOT EXISTS idx_security_events_created ON public.security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_actor ON public.security_events(actor_id);
CREATE INDEX IF NOT EXISTS idx_security_events_event ON public.security_events(event);

-- 3. Rate limit table for owner-sensitive actions
CREATE TABLE IF NOT EXISTS public.owner_rate_limits (
  actor_id uuid NOT NULL,
  bucket text NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, bucket)
);
GRANT ALL ON public.owner_rate_limits TO service_role;
ALTER TABLE public.owner_rate_limits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "orl_service_only" ON public.owner_rate_limits;
CREATE POLICY "orl_service_only" ON public.owner_rate_limits FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.owner_check_rate_limit(_actor_id uuid, _bucket text, _max integer DEFAULT 30, _window_seconds integer DEFAULT 60)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count integer;
BEGIN
  INSERT INTO public.owner_rate_limits(actor_id, bucket, request_count, window_started_at)
  VALUES (_actor_id, _bucket, 1, now())
  ON CONFLICT (actor_id, bucket) DO UPDATE SET
    request_count = CASE WHEN owner_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN 1 ELSE owner_rate_limits.request_count + 1 END,
    window_started_at = CASE WHEN owner_rate_limits.window_started_at <= now() - make_interval(secs => _window_seconds) THEN now() ELSE owner_rate_limits.window_started_at END
  RETURNING request_count INTO v_count;
  IF v_count > _max THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED' USING ERRCODE = 'P0001';
  END IF;
END; $$;
REVOKE EXECUTE ON FUNCTION public.owner_check_rate_limit(uuid,text,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_check_rate_limit(uuid,text,integer,integer) TO service_role;

-- 4. Helper to log security events
CREATE OR REPLACE FUNCTION public.log_security_event(_actor uuid, _target uuid, _event text, _severity text, _metadata jsonb)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.security_events(actor_id, target_user_id, event, severity, metadata)
  VALUES (_actor, _target, _event, COALESCE(_severity, 'info'), COALESCE(_metadata, '{}'::jsonb));
$$;
REVOKE EXECUTE ON FUNCTION public.log_security_event(uuid,uuid,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_security_event(uuid,uuid,text,text,jsonb) TO service_role;
