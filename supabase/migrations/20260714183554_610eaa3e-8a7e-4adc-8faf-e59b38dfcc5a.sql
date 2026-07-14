CREATE TABLE public.nexora_prompt_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flow TEXT NOT NULL,
  brain TEXT NOT NULL,
  base_version INTEGER,
  candidate_prompt TEXT NOT NULL,
  simulation_score NUMERIC NOT NULL DEFAULT 0,
  risk_score NUMERIC NOT NULL DEFAULT 0,
  estimated_gain NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_nx_prompt_candidates_flow_brain ON public.nexora_prompt_candidates(flow, brain);
CREATE INDEX idx_nx_prompt_candidates_status ON public.nexora_prompt_candidates(status);

GRANT ALL ON public.nexora_prompt_candidates TO service_role;
ALTER TABLE public.nexora_prompt_candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role manages prompt candidates"
  ON public.nexora_prompt_candidates FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER trg_nx_prompt_candidates_updated_at
  BEFORE UPDATE ON public.nexora_prompt_candidates
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();