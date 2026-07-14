
CREATE TABLE public.nexora_brain_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  flow TEXT NOT NULL,
  version INTEGER NOT NULL,
  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  prompt_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  quality_profile TEXT,
  status TEXT NOT NULL DEFAULT 'testing' CHECK (status IN ('active','testing','archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.nexora_brain_versions TO service_role;
ALTER TABLE public.nexora_brain_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_versions_service_only" ON public.nexora_brain_versions FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE UNIQUE INDEX idx_brain_versions_unique ON public.nexora_brain_versions(brain_name, flow, version);
CREATE INDEX idx_brain_versions_status ON public.nexora_brain_versions(status);
CREATE INDEX idx_brain_versions_brain ON public.nexora_brain_versions(brain_name, flow);

CREATE TABLE public.nexora_brain_evolution_candidates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain TEXT NOT NULL,
  flow TEXT NOT NULL,
  current_version INTEGER,
  proposed_version INTEGER,
  reason TEXT NOT NULL,
  expected_improvement NUMERIC NOT NULL DEFAULT 0,
  confidence_score NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','testing','approved','rejected','rollback')),
  simulation_result JSONB NOT NULL DEFAULT '{}'::jsonb,
  proposed_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.nexora_brain_evolution_candidates TO service_role;
ALTER TABLE public.nexora_brain_evolution_candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_evo_service_only" ON public.nexora_brain_evolution_candidates FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE INDEX idx_brain_evo_brain ON public.nexora_brain_evolution_candidates(brain, flow);
CREATE INDEX idx_brain_evo_status ON public.nexora_brain_evolution_candidates(status);
CREATE INDEX idx_brain_evo_created ON public.nexora_brain_evolution_candidates(created_at DESC);
CREATE TRIGGER trg_brain_evo_updated
BEFORE UPDATE ON public.nexora_brain_evolution_candidates
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.nexora_brain_knowledge
  ADD COLUMN IF NOT EXISTS relationship_type TEXT CHECK (relationship_type IN ('improves','causes','fixes','depends_on'));
CREATE INDEX IF NOT EXISTS idx_brain_knowledge_rel ON public.nexora_brain_knowledge(relationship_type);
