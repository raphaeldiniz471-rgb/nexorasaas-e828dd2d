
CREATE TABLE public.nexora_brain_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario_key text NOT NULL,
  brains text[] NOT NULL,
  team_hash text NOT NULL,
  runs integer NOT NULL DEFAULT 0,
  avg_quality numeric NOT NULL DEFAULT 0,
  best_quality numeric NOT NULL DEFAULT 0,
  last_quality numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX nexora_brain_teams_key_hash ON public.nexora_brain_teams(scenario_key, team_hash);
CREATE INDEX nexora_brain_teams_key_quality ON public.nexora_brain_teams(scenario_key, avg_quality DESC);
GRANT SELECT ON public.nexora_brain_teams TO authenticated;
GRANT ALL ON public.nexora_brain_teams TO service_role;
ALTER TABLE public.nexora_brain_teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "teams read auth" ON public.nexora_brain_teams FOR SELECT TO authenticated USING (true);
