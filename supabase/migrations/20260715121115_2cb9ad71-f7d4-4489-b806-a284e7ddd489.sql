ALTER TABLE public.ai_gateway_calls
  ADD COLUMN IF NOT EXISTS brain text,
  ADD COLUMN IF NOT EXISTS flow text,
  ADD COLUMN IF NOT EXISTS native boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quality numeric;

CREATE INDEX IF NOT EXISTS ai_gateway_calls_brain_idx
  ON public.ai_gateway_calls (brain, flow, created_at DESC);