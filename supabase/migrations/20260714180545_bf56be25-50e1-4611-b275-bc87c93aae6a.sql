CREATE TABLE IF NOT EXISTS public.nexora_quality_intelligence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flow text NOT NULL,
  brain text,
  total_generations integer NOT NULL DEFAULT 0,
  approved_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  fallback_count integer NOT NULL DEFAULT 0,
  approval_rate numeric,
  average_score numeric,
  average_semantic_score numeric,
  average_final_score numeric,
  average_attempts numeric,
  average_duration_ms numeric,
  common_issues jsonb NOT NULL DEFAULT '{}'::jsonb,
  model_performance jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_analysis_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nexora_quality_intelligence_flow_brain_key UNIQUE (flow, brain)
);

CREATE INDEX IF NOT EXISTS idx_nqi_flow ON public.nexora_quality_intelligence(flow);
CREATE INDEX IF NOT EXISTS idx_nqi_brain ON public.nexora_quality_intelligence(brain);
CREATE INDEX IF NOT EXISTS idx_nqi_last_analysis_at ON public.nexora_quality_intelligence(last_analysis_at DESC);

GRANT ALL ON public.nexora_quality_intelligence TO service_role;

ALTER TABLE public.nexora_quality_intelligence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "quality_intelligence_service_only"
  ON public.nexora_quality_intelligence
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER trg_nqi_updated_at
  BEFORE UPDATE ON public.nexora_quality_intelligence
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();