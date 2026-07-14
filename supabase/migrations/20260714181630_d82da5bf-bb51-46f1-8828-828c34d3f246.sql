-- Deduplica linhas com mesmo (flow, brain NULL) mantendo a mais recente e recria unique com NULLS NOT DISTINCT
WITH dups AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY flow, brain ORDER BY last_analysis_at DESC NULLS LAST, updated_at DESC) AS rn
  FROM public.nexora_quality_intelligence
)
DELETE FROM public.nexora_quality_intelligence WHERE id IN (SELECT id FROM dups WHERE rn > 1);

ALTER TABLE public.nexora_quality_intelligence DROP CONSTRAINT IF EXISTS nexora_quality_intelligence_flow_brain_key;
DROP INDEX IF EXISTS public.nexora_quality_intelligence_flow_brain_key;
ALTER TABLE public.nexora_quality_intelligence ADD CONSTRAINT nexora_quality_intelligence_flow_brain_key UNIQUE NULLS NOT DISTINCT (flow, brain);