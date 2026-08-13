DROP POLICY IF EXISTS "Users can manage their own project jobs" ON public.nexora_job_queue;

CREATE POLICY "Users manage jobs of their own projects"
ON public.nexora_job_queue
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id::text = nexora_job_queue.project_id AND p.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.projects p WHERE p.id::text = nexora_job_queue.project_id AND p.user_id = auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.nexora_job_queue TO authenticated;
GRANT ALL ON public.nexora_job_queue TO service_role;