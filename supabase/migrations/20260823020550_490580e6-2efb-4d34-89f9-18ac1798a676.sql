ALTER TABLE public.nexora_creative_jobs
  ADD COLUMN IF NOT EXISTS lock_token text,
  ADD COLUMN IF NOT EXISTS locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS retry_after timestamptz,
  ADD COLUMN IF NOT EXISTS segment_index integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS segment_total integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS segment_urls jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.nexora_engine_breaker (
  id text PRIMARY KEY,
  state text NOT NULL DEFAULT 'closed',
  failures integer NOT NULL DEFAULT 0,
  last_error text,
  opened_at timestamptz,
  reopen_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.nexora_engine_breaker TO authenticated;
GRANT ALL ON public.nexora_engine_breaker TO service_role;
ALTER TABLE public.nexora_engine_breaker ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "breaker readable by authenticated" ON public.nexora_engine_breaker;
CREATE POLICY "breaker readable by authenticated" ON public.nexora_engine_breaker
  FOR SELECT TO authenticated USING (true);