
-- 1) Recomendações
CREATE TABLE public.nexora_quality_recommendations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  flow TEXT NOT NULL,
  brain TEXT NOT NULL,
  issue_code TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'structural',
  frequency INTEGER NOT NULL DEFAULT 0,
  impact NUMERIC NOT NULL DEFAULT 0,
  recommendation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  applied_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX nqrec_flow_brain_issue_key ON public.nexora_quality_recommendations (flow, brain, issue_code) NULLS NOT DISTINCT;
CREATE INDEX idx_nqrec_status ON public.nexora_quality_recommendations (status);
CREATE INDEX idx_nqrec_impact ON public.nexora_quality_recommendations (impact DESC);
GRANT ALL ON public.nexora_quality_recommendations TO service_role;
ALTER TABLE public.nexora_quality_recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all_nqrec" ON public.nexora_quality_recommendations FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 2) Versões de prompt
CREATE TABLE public.nexora_prompt_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  flow TEXT NOT NULL,
  brain TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  prompt_hash TEXT NOT NULL,
  quality_score_before NUMERIC,
  quality_score_after NUMERIC,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_npv_flow_brain ON public.nexora_prompt_versions (flow, brain);
CREATE INDEX idx_npv_created ON public.nexora_prompt_versions (created_at DESC);
GRANT ALL ON public.nexora_prompt_versions TO service_role;
ALTER TABLE public.nexora_prompt_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all_npv" ON public.nexora_prompt_versions FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 3) Casos de teste
CREATE TABLE public.nexora_quality_tests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  flow TEXT NOT NULL,
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  expected_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_score NUMERIC,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_nqt_flow ON public.nexora_quality_tests (flow);
CREATE INDEX idx_nqt_status ON public.nexora_quality_tests (status);
GRANT ALL ON public.nexora_quality_tests TO service_role;
ALTER TABLE public.nexora_quality_tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all_nqt" ON public.nexora_quality_tests FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Trigger updated_at
CREATE TRIGGER trg_nqrec_updated BEFORE UPDATE ON public.nexora_quality_recommendations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_nqt_updated BEFORE UPDATE ON public.nexora_quality_tests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
