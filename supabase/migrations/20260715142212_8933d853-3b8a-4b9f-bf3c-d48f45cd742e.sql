
CREATE TABLE public.nexora_brain_contributions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  scenario_key TEXT NOT NULL,
  brain TEXT NOT NULL,
  runs INTEGER NOT NULL DEFAULT 0,
  avg_quality NUMERIC NOT NULL DEFAULT 0,
  best_quality NUMERIC NOT NULL DEFAULT 0,
  avg_latency_ms NUMERIC NOT NULL DEFAULT 0,
  last_quality NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scenario_key, brain)
);
GRANT ALL ON public.nexora_brain_contributions TO service_role;
ALTER TABLE public.nexora_brain_contributions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "svc only contributions" ON public.nexora_brain_contributions FOR ALL USING (false) WITH CHECK (false);
