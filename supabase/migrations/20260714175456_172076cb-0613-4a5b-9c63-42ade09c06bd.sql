ALTER TABLE public.nexora_quality_logs
  ADD COLUMN IF NOT EXISTS configured_structural_weight numeric,
  ADD COLUMN IF NOT EXISTS configured_semantic_weight numeric,
  ADD COLUMN IF NOT EXISTS effective_structural_weight numeric,
  ADD COLUMN IF NOT EXISTS effective_semantic_weight numeric,
  ADD COLUMN IF NOT EXISTS semantic_execution_reason text;