
CREATE TABLE public.nexora_brain_components (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  description TEXT,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  signature TEXT,
  body TEXT NOT NULL,
  inputs JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs JSONB NOT NULL DEFAULT '{}'::jsonb,
  dependencies TEXT[] NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1,
  quality NUMERIC NOT NULL DEFAULT 0.5,
  confidence NUMERIC NOT NULL DEFAULT 0.5,
  score NUMERIC NOT NULL DEFAULT 0.5,
  usage_count INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  failure_count INTEGER NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(brain_name, name, version)
);
CREATE INDEX idx_brain_components_brain ON public.nexora_brain_components(brain_name, active);
CREATE INDEX idx_brain_components_kw ON public.nexora_brain_components USING GIN(keywords);
CREATE INDEX idx_brain_components_sig ON public.nexora_brain_components(brain_name, signature);
GRANT SELECT ON public.nexora_brain_components TO authenticated;
GRANT ALL ON public.nexora_brain_components TO service_role;
ALTER TABLE public.nexora_brain_components ENABLE ROW LEVEL SECURITY;
CREATE POLICY "components readable" ON public.nexora_brain_components FOR SELECT TO authenticated USING (true);

CREATE TABLE public.nexora_brain_component_relations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source_component_id UUID NOT NULL REFERENCES public.nexora_brain_components(id) ON DELETE CASCADE,
  target_component_id UUID NOT NULL REFERENCES public.nexora_brain_components(id) ON DELETE CASCADE,
  relation TEXT NOT NULL CHECK (relation IN ('uses','depends_on','replaces','improves','complements','conflicts_with')),
  weight NUMERIC NOT NULL DEFAULT 1,
  observations INTEGER NOT NULL DEFAULT 1,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(source_component_id, target_component_id, relation)
);
GRANT SELECT ON public.nexora_brain_component_relations TO authenticated;
GRANT ALL ON public.nexora_brain_component_relations TO service_role;
ALTER TABLE public.nexora_brain_component_relations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "component relations readable" ON public.nexora_brain_component_relations FOR SELECT TO authenticated USING (true);

CREATE TABLE public.nexora_brain_component_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  component_id UUID NOT NULL REFERENCES public.nexora_brain_components(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  body TEXT NOT NULL,
  quality NUMERIC NOT NULL DEFAULT 0.5,
  changelog TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(component_id, version)
);
GRANT SELECT ON public.nexora_brain_component_versions TO authenticated;
GRANT ALL ON public.nexora_brain_component_versions TO service_role;
ALTER TABLE public.nexora_brain_component_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "component versions readable" ON public.nexora_brain_component_versions FOR SELECT TO authenticated USING (true);

CREATE TABLE public.nexora_brain_independence (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL UNIQUE,
  native_coverage NUMERIC NOT NULL DEFAULT 0,
  component_coverage NUMERIC NOT NULL DEFAULT 0,
  pattern_coverage NUMERIC NOT NULL DEFAULT 0,
  template_coverage NUMERIC NOT NULL DEFAULT 0,
  assembly_coverage NUMERIC NOT NULL DEFAULT 0,
  independence_score NUMERIC NOT NULL DEFAULT 0,
  reuse_rate NUMERIC NOT NULL DEFAULT 0,
  total_inferences INTEGER NOT NULL DEFAULT 0,
  native_inferences INTEGER NOT NULL DEFAULT 0,
  fallback_inferences INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_independence TO authenticated;
GRANT ALL ON public.nexora_brain_independence TO service_role;
ALTER TABLE public.nexora_brain_independence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "independence readable" ON public.nexora_brain_independence FOR SELECT TO authenticated USING (true);
