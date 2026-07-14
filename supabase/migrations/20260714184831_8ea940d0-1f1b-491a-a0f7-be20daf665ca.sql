
-- ============ nexora_brain_memory ============
CREATE TABLE public.nexora_brain_memory (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  flow TEXT NOT NULL,
  memory_type TEXT NOT NULL CHECK (memory_type IN ('successful_pattern','failure_pattern','optimization','preference','constraint')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('quality_logs','quality_evolution','manual','benchmark')),
  confidence_score NUMERIC NOT NULL DEFAULT 0.5,
  usage_count INTEGER NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.nexora_brain_memory TO service_role;
ALTER TABLE public.nexora_brain_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_memory_service_only" ON public.nexora_brain_memory FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE INDEX idx_brain_memory_brain ON public.nexora_brain_memory(brain_name);
CREATE INDEX idx_brain_memory_flow ON public.nexora_brain_memory(flow);
CREATE INDEX idx_brain_memory_type ON public.nexora_brain_memory(memory_type);
CREATE INDEX idx_brain_memory_confidence ON public.nexora_brain_memory(confidence_score DESC);
CREATE UNIQUE INDEX idx_brain_memory_unique ON public.nexora_brain_memory(brain_name, flow, memory_type, title);

CREATE TRIGGER trg_brain_memory_updated_at
BEFORE UPDATE ON public.nexora_brain_memory
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ nexora_brain_performance ============
CREATE TABLE public.nexora_brain_performance (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  flow TEXT NOT NULL,
  total_generations INTEGER NOT NULL DEFAULT 0,
  approval_rate NUMERIC NOT NULL DEFAULT 0,
  average_score NUMERIC NOT NULL DEFAULT 0,
  average_final_score NUMERIC NOT NULL DEFAULT 0,
  common_failures JSONB NOT NULL DEFAULT '[]'::jsonb,
  best_patterns JSONB NOT NULL DEFAULT '[]'::jsonb,
  worst_patterns JSONB NOT NULL DEFAULT '[]'::jsonb,
  evolution_score NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.nexora_brain_performance TO service_role;
ALTER TABLE public.nexora_brain_performance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_perf_service_only" ON public.nexora_brain_performance FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE UNIQUE INDEX idx_brain_perf_unique ON public.nexora_brain_performance(brain_name, flow);
CREATE INDEX idx_brain_perf_evolution ON public.nexora_brain_performance(evolution_score DESC);

CREATE TRIGGER trg_brain_perf_updated_at
BEFORE UPDATE ON public.nexora_brain_performance
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
