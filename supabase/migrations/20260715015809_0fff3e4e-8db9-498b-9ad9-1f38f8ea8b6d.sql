ALTER TABLE public.nexora_quality_logs ADD COLUMN IF NOT EXISTS brain text;
UPDATE public.nexora_quality_logs SET brain = meta->>'brain' WHERE brain IS NULL AND meta ? 'brain';
CREATE INDEX IF NOT EXISTS idx_nexora_quality_logs_brain ON public.nexora_quality_logs (brain, flow, created_at DESC);