
ALTER TABLE public.nexora_brain_specializations ADD COLUMN IF NOT EXISTS tier text NOT NULL DEFAULT 'specialist';

CREATE TABLE IF NOT EXISTS public.nexora_brain_evolution_hypotheses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario_key text NOT NULL,
  hypothesis text NOT NULL,
  target text NOT NULL,
  tests integer NOT NULL DEFAULT 0,
  positives integer NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'exploring',
  quality_before numeric NOT NULL DEFAULT 0,
  quality_after numeric NOT NULL DEFAULT 0,
  impact numeric NOT NULL DEFAULT 0,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scenario_key, hypothesis, target)
);

GRANT ALL ON public.nexora_brain_evolution_hypotheses TO service_role;
ALTER TABLE public.nexora_brain_evolution_hypotheses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "svc only evo hyp" ON public.nexora_brain_evolution_hypotheses USING (false) WITH CHECK (false);
