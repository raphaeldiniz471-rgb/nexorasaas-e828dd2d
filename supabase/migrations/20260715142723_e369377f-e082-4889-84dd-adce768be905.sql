
CREATE TABLE public.nexora_brain_governance_proposals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  scenario_key TEXT NOT NULL,
  baseline_hash TEXT NOT NULL,
  variant_hash TEXT NOT NULL,
  baseline_quality NUMERIC NOT NULL DEFAULT 0,
  variant_quality NUMERIC NOT NULL DEFAULT 0,
  delta NUMERIC NOT NULL DEFAULT 0,
  decision TEXT NOT NULL DEFAULT 'pending',
  reason TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.nexora_brain_governance_proposals TO service_role;
ALTER TABLE public.nexora_brain_governance_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "svc only proposals" ON public.nexora_brain_governance_proposals FOR ALL USING (false) WITH CHECK (false);

CREATE TABLE public.nexora_brain_specializations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain TEXT NOT NULL,
  scenario_key TEXT NOT NULL,
  label TEXT NOT NULL,
  runs INTEGER NOT NULL DEFAULT 0,
  avg_quality NUMERIC NOT NULL DEFAULT 0,
  stability NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brain, scenario_key)
);
GRANT ALL ON public.nexora_brain_specializations TO service_role;
ALTER TABLE public.nexora_brain_specializations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "svc only specs" ON public.nexora_brain_specializations FOR ALL USING (false) WITH CHECK (false);
