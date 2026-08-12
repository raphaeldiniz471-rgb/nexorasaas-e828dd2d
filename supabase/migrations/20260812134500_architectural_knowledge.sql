CREATE TABLE public.nexora_job_queue (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id TEXT,
    task_type TEXT,
    payload JSONB,
    status TEXT DEFAULT 'pending',
    attempts INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
GRANT ALL ON public.nexora_job_queue TO authenticated;
GRANT ALL ON public.nexora_job_queue TO service_role;
ALTER TABLE public.nexora_job_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can see all jobs" ON public.nexora_job_queue FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert jobs" ON public.nexora_job_queue FOR INSERT TO authenticated WITH CHECK (true);
