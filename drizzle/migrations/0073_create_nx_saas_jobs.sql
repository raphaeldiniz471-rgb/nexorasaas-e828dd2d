CREATE TABLE public.nx_saas_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  project_id uuid,
  step text NOT NULL DEFAULT 'plan',
  repairs int NOT NULL DEFAULT 0,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.nx_saas_jobs TO authenticated;
GRANT ALL ON public.nx_saas_jobs TO service_role;
ALTER TABLE public.nx_saas_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own jobs select" ON public.nx_saas_jobs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own jobs insert" ON public.nx_saas_jobs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own jobs update" ON public.nx_saas_jobs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX nx_saas_jobs_user_idx ON public.nx_saas_jobs(user_id, created_at DESC);