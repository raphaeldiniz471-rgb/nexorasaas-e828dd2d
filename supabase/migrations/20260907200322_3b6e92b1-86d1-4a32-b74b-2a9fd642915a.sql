CREATE TABLE public.nexora_engine_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID,
  niche TEXT NOT NULL DEFAULT 'generico',
  engine_version TEXT NOT NULL DEFAULT 'NEXORA_GENERATIVE_ENGINE_V1',
  fingerprint_hash TEXT NOT NULL DEFAULT '',
  fingerprint_tokens JSONB NOT NULL DEFAULT '[]'::jsonb,
  similarity NUMERIC NOT NULL DEFAULT 0,
  recompose_attempts INTEGER NOT NULL DEFAULT 0,
  briefing JSONB,
  strategy JSONB,
  copy_brief JSONB,
  architecture JSONB,
  design_tokens JSONB,
  composition JSONB,
  assets JSONB,
  qa JSONB,
  score JSONB,
  repairs JSONB,
  stages JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX nexora_engine_runs_niche_created_idx ON public.nexora_engine_runs (niche, created_at DESC);
CREATE INDEX nexora_engine_runs_project_idx ON public.nexora_engine_runs (project_id);

GRANT ALL ON public.nexora_engine_runs TO service_role;

ALTER TABLE public.nexora_engine_runs ENABLE ROW LEVEL SECURITY;