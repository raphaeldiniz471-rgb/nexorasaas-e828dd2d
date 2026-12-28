ALTER TABLE public.nexora_quality_logs
ADD COLUMN IF NOT EXISTS quality_status text;

CREATE INDEX IF NOT EXISTS idx_nexora_quality_logs_quality_status
ON public.nexora_quality_logs (quality_status);