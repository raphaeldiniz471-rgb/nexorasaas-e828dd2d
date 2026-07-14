-- nexora_prompt_experiments
CREATE TABLE public.nexora_prompt_experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flow TEXT NOT NULL,
  brain TEXT NOT NULL,
  experiment_name TEXT NOT NULL,
  control_version INTEGER NOT NULL,
  variant_version INTEGER NOT NULL,
  traffic_percentage INTEGER NOT NULL DEFAULT 0 CHECK (traffic_percentage >= 0 AND traffic_percentage <= 100),
  status TEXT NOT NULL DEFAULT 'draft',
  winner_version INTEGER,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_nx_prompt_experiments_flow_brain ON public.nexora_prompt_experiments(flow, brain);
CREATE INDEX idx_nx_prompt_experiments_status ON public.nexora_prompt_experiments(status);

GRANT ALL ON public.nexora_prompt_experiments TO service_role;
ALTER TABLE public.nexora_prompt_experiments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role manages prompt experiments"
  ON public.nexora_prompt_experiments FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER trg_nx_prompt_experiments_updated_at
  BEFORE UPDATE ON public.nexora_prompt_experiments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- nexora_quality_benchmarks
CREATE TABLE public.nexora_quality_benchmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flow TEXT NOT NULL,
  test_name TEXT NOT NULL,
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  expected_quality NUMERIC NOT NULL DEFAULT 0,
  actual_quality NUMERIC NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT false,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_nx_quality_benchmarks_flow ON public.nexora_quality_benchmarks(flow);
CREATE INDEX idx_nx_quality_benchmarks_created_at ON public.nexora_quality_benchmarks(created_at DESC);

GRANT ALL ON public.nexora_quality_benchmarks TO service_role;
ALTER TABLE public.nexora_quality_benchmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role manages quality benchmarks"
  ON public.nexora_quality_benchmarks FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');