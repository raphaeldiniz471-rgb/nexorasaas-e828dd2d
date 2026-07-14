ALTER TABLE public.nexora_quality_logs
  ADD COLUMN IF NOT EXISTS semantic_score numeric,
  ADD COLUMN IF NOT EXISTS final_score numeric,
  ADD COLUMN IF NOT EXISTS semantic_analysis jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_nexora_quality_logs_final_score
  ON public.nexora_quality_logs (final_score);
CREATE INDEX IF NOT EXISTS idx_nexora_quality_logs_semantic_score
  ON public.nexora_quality_logs (semantic_score);