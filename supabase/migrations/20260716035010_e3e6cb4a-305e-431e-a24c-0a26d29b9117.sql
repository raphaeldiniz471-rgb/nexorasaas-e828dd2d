
CREATE TABLE public.nexora_pipeline_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  prompt TEXT,
  category TEXT,
  niche TEXT,
  intent TEXT,
  status TEXT NOT NULL,
  error_code TEXT,
  first_pass_status TEXT,
  repaired BOOLEAN NOT NULL DEFAULT false,
  repair_stages TEXT[] NOT NULL DEFAULT '{}',
  duration_ms INTEGER NOT NULL DEFAULT 0,
  stage_timings JSONB NOT NULL DEFAULT '{}'::jsonb,
  pipeline_version TEXT,
  library_version TEXT,
  ui_version TEXT,
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_pipeline_executions TO authenticated;
GRANT ALL ON public.nexora_pipeline_executions TO service_role;
ALTER TABLE public.nexora_pipeline_executions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads pipeline executions" ON public.nexora_pipeline_executions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'));
CREATE INDEX idx_pipeline_exec_created ON public.nexora_pipeline_executions (created_at DESC);
CREATE INDEX idx_pipeline_exec_niche ON public.nexora_pipeline_executions (niche);
CREATE INDEX idx_pipeline_exec_status ON public.nexora_pipeline_executions (status);
CREATE INDEX idx_pipeline_exec_error ON public.nexora_pipeline_executions (error_code);
