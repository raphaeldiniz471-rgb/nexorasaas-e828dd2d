
-- Reconciliar schema divergente do Brain: código espera brain_name/total_score/etc.
ALTER TABLE public.nexora_brain_execution_memory
  ADD COLUMN IF NOT EXISTS brain_name text
  GENERATED ALWAYS AS (brain_id) STORED;
CREATE INDEX IF NOT EXISTS idx_nbxm_brain_name_created
  ON public.nexora_brain_execution_memory(brain_name, created_at DESC);

ALTER TABLE public.nexora_brain_metrics
  ADD COLUMN IF NOT EXISTS brain_name text,
  ADD COLUMN IF NOT EXISTS total_score numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS speed numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS accuracy numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reuse_rate numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cost_score numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS independence_score numeric NOT NULL DEFAULT 0;

-- Sincroniza brain_name com a coluna canônica `brain`
UPDATE public.nexora_brain_metrics SET brain_name = brain WHERE brain_name IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS nexora_brain_metrics_brain_name_key
  ON public.nexora_brain_metrics(brain_name);
