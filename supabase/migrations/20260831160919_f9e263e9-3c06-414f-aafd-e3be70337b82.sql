
CREATE TABLE IF NOT EXISTS public.application_execution_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id text NOT NULL UNIQUE,
  application_id text NOT NULL,
  project_id text NOT NULL,
  user_id uuid,
  trace_id text NOT NULL,
  attempt int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'QUEUED',
  contract jsonb NOT NULL,
  files jsonb NOT NULL DEFAULT '[]'::jsonb,
  result jsonb,
  worker_id text,
  lease_until timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT application_execution_jobs_status_chk CHECK (status IN
    ('QUEUED','CLAIMED','RUNNING','SUCCEEDED','FAILED','UNSUPPORTED','CANCELLED','EXPIRED'))
);
CREATE INDEX IF NOT EXISTS aej_status_idx ON public.application_execution_jobs(status, created_at);
CREATE INDEX IF NOT EXISTS aej_project_idx ON public.application_execution_jobs(project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.application_execution_events (
  id bigserial PRIMARY KEY,
  execution_id text NOT NULL,
  trace_id text NOT NULL,
  stage text NOT NULL,
  event text NOT NULL,
  level text NOT NULL DEFAULT 'info',
  message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aee_exec_idx ON public.application_execution_events(execution_id, id);

GRANT SELECT ON public.application_execution_jobs TO authenticated;
GRANT ALL ON public.application_execution_jobs TO service_role;
GRANT SELECT ON public.application_execution_events TO authenticated;
GRANT ALL ON public.application_execution_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.application_execution_events_id_seq TO service_role;

ALTER TABLE public.application_execution_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_execution_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own execution jobs" ON public.application_execution_jobs;
CREATE POLICY "own execution jobs" ON public.application_execution_jobs
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "own execution events" ON public.application_execution_events;
CREATE POLICY "own execution events" ON public.application_execution_events
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.application_execution_jobs j
    WHERE j.execution_id = application_execution_events.execution_id AND j.user_id = auth.uid()
  ));

-- Reserva atômica de um job com lease.
CREATE OR REPLACE FUNCTION public.nexora_claim_execution_job(_worker_id text, _lease_seconds int DEFAULT 900)
RETURNS SETOF public.application_execution_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- devolve jobs com lease expirado para a fila
  UPDATE public.application_execution_jobs
     SET status='QUEUED', worker_id=NULL, lease_until=NULL, updated_at=now()
   WHERE status IN ('CLAIMED','RUNNING') AND lease_until IS NOT NULL AND lease_until < now();

  RETURN QUERY
  UPDATE public.application_execution_jobs j
     SET status='CLAIMED', worker_id=_worker_id,
         lease_until=now() + make_interval(secs => GREATEST(_lease_seconds,30)),
         started_at=COALESCE(j.started_at, now()), updated_at=now()
   WHERE j.id = (
     SELECT k.id FROM public.application_execution_jobs k
      WHERE k.status='QUEUED'
      ORDER BY k.created_at
      FOR UPDATE SKIP LOCKED LIMIT 1)
  RETURNING j.*;
END; $$;

CREATE OR REPLACE FUNCTION public.nexora_heartbeat_execution_job(_execution_id text, _worker_id text, _status text, _lease_seconds int DEFAULT 900)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF _status NOT IN ('CLAIMED','RUNNING') THEN RAISE EXCEPTION 'invalid heartbeat status %', _status; END IF;
  UPDATE public.application_execution_jobs
     SET status=_status, lease_until=now() + make_interval(secs => GREATEST(_lease_seconds,30)), updated_at=now()
   WHERE execution_id=_execution_id AND worker_id=_worker_id AND status IN ('CLAIMED','RUNNING');
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END; $$;

CREATE OR REPLACE FUNCTION public.nexora_finish_execution_job(_execution_id text, _worker_id text, _status text, _result jsonb)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF _status NOT IN ('SUCCEEDED','FAILED','UNSUPPORTED','CANCELLED','EXPIRED') THEN
    RAISE EXCEPTION 'invalid final status %', _status;
  END IF;
  -- idempotente: só finaliza quem ainda não está finalizado
  UPDATE public.application_execution_jobs
     SET status=_status, result=_result, finished_at=now(), lease_until=NULL, updated_at=now()
   WHERE execution_id=_execution_id
     AND (worker_id=_worker_id OR _worker_id IS NULL)
     AND status IN ('QUEUED','CLAIMED','RUNNING');
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END; $$;

REVOKE ALL ON FUNCTION public.nexora_claim_execution_job(text,int) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.nexora_heartbeat_execution_job(text,text,text,int) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.nexora_finish_execution_job(text,text,text,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_claim_execution_job(text,int) TO service_role;
GRANT EXECUTE ON FUNCTION public.nexora_heartbeat_execution_job(text,text,text,int) TO service_role;
GRANT EXECUTE ON FUNCTION public.nexora_finish_execution_job(text,text,text,jsonb) TO service_role;
