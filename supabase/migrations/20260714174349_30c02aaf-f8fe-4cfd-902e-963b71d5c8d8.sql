ALTER TABLE public.nexora_quality_logs
  ADD COLUMN IF NOT EXISTS structural_weight numeric,
  ADD COLUMN IF NOT EXISTS semantic_weight numeric;