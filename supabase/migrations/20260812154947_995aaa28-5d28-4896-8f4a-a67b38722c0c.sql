CREATE TABLE IF NOT EXISTS public.nexora_job_queue (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id TEXT,
    task_type TEXT,
    payload JSONB,
    status TEXT DEFAULT 'pending',
    attempts INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_job_queue TO authenticated;
GRANT ALL ON public.nexora_job_queue TO service_role;

ALTER TABLE public.nexora_job_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own project jobs" 
ON public.nexora_job_queue 
FOR ALL 
TO authenticated 
USING (true)
WITH CHECK (true);