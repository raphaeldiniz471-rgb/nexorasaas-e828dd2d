
CREATE TABLE IF NOT EXISTS public.nexora_brain_strategic_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario_key text NOT NULL,
  objective text NOT NULL,
  gap text NOT NULL,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  impact numeric NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  necessity numeric NOT NULL DEFAULT 0,
  priority numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed',
  outcome jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scenario_key, objective)
);
GRANT ALL ON public.nexora_brain_strategic_plans TO service_role;
ALTER TABLE public.nexora_brain_strategic_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "svc only strat" ON public.nexora_brain_strategic_plans USING (false) WITH CHECK (false);
