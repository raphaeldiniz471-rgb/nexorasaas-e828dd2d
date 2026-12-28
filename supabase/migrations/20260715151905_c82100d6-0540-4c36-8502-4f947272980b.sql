CREATE INDEX IF NOT EXISTS idx_ndc_status_category_rank
  ON public.nexora_design_components (status, category, ranking_score DESC);
CREATE INDEX IF NOT EXISTS idx_nbxm_brain_created
  ON public.nexora_brain_execution_memory (brain_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nbap_status_score
  ON public.nexora_brain_architecture_proposals (status, council_score DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nbsp_status_priority
  ON public.nexora_brain_strategic_plans (status, priority DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nbeh_status_scenario
  ON public.nexora_brain_evolution_hypotheses (status, scenario_key);
CREATE INDEX IF NOT EXISTS idx_nbcontrib_created
  ON public.nexora_brain_contributions (scenario_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_gateway_calls_created
  ON public.ai_gateway_calls (created_at DESC);