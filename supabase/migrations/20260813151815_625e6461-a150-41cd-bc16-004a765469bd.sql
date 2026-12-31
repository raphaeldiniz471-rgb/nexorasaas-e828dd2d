-- Durable background queue used by src/lib/job-queue.server.ts.
-- Project ownership is anchored to ai_builder_projects (the canonical project table).
CREATE TABLE IF NOT EXISTS public.nexora_job_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('project_generation','build','deploy','migration','ai_batch','media_processing')),
  priority text NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('CRITICAL','HIGH','NORMAL','LOW','BACKGROUND')),
  status text NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','RUNNING','RETRYING','COMPLETED','FAILED','CANCELLED')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key text,
  trace_id text NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  error text,
  started_at timestamptz,
  finished_at timestamptz,
  last_retry_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS nexora_job_queue_status_priority_idx
  ON public.nexora_job_queue(status, priority, created_at);
CREATE INDEX IF NOT EXISTS nexora_job_queue_project_idx
  ON public.nexora_job_queue(project_id, created_at DESC);

ALTER TABLE public.nexora_job_queue ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_job_queue TO authenticated;
GRANT ALL ON public.nexora_job_queue TO service_role;

DROP POLICY IF EXISTS "Users can manage their own project jobs" ON public.nexora_job_queue;
DROP POLICY IF EXISTS "Users manage jobs of their own projects" ON public.nexora_job_queue;
CREATE POLICY "Users manage jobs of their own projects"
ON public.nexora_job_queue
FOR ALL
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.ai_builder_projects p
  WHERE p.id = nexora_job_queue.project_id AND p.user_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.ai_builder_projects p
  WHERE p.id = nexora_job_queue.project_id AND p.user_id = auth.uid()
));

-- Dead-letter records are worker-only; authenticated clients cannot inspect or mutate them.
CREATE TABLE IF NOT EXISTS public.nexora_dead_letter_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.nexora_job_queue(id) ON DELETE CASCADE,
  reason text NOT NULL,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.nexora_dead_letter_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nexora_dead_letter_queue FROM anon, authenticated;
GRANT ALL ON public.nexora_dead_letter_queue TO service_role;
CREATE INDEX IF NOT EXISTS nexora_dead_letter_job_idx
  ON public.nexora_dead_letter_queue(job_id, created_at DESC);
