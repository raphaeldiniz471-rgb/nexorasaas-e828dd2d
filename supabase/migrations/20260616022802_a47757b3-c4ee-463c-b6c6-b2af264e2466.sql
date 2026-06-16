
-- Components catalog
CREATE TABLE public.nexora_design_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- navbar|hero|benefits|social_proof|pricing|faq|forms|dashboard|footer|animation
  niche TEXT, -- saas|ecommerce|agencia|barbearia|restaurante|salao|petshop|clinica|startup|ia|fintech|generic
  variant TEXT,
  description TEXT,
  html TEXT NOT NULL,
  css TEXT,
  animation_class TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  preview_image_url TEXT,
  score_conversion NUMERIC(4,2) NOT NULL DEFAULT 7.0,
  score_design NUMERIC(4,2) NOT NULL DEFAULT 7.0,
  score_usability NUMERIC(4,2) NOT NULL DEFAULT 7.0,
  score_responsive NUMERIC(4,2) NOT NULL DEFAULT 7.0,
  score_performance NUMERIC(4,2) NOT NULL DEFAULT 7.0,
  ranking_score NUMERIC(5,2) GENERATED ALWAYS AS (
    (score_conversion + score_design + score_usability + score_responsive + score_performance) / 5.0
  ) STORED,
  priority INT NOT NULL DEFAULT 100,
  usage_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active', -- active|deprecated|draft
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX nexora_design_components_cat_idx ON public.nexora_design_components(category, niche, status);
CREATE INDEX nexora_design_components_rank_idx ON public.nexora_design_components(ranking_score DESC);

GRANT SELECT ON public.nexora_design_components TO authenticated;
GRANT ALL ON public.nexora_design_components TO service_role;
ALTER TABLE public.nexora_design_components ENABLE ROW LEVEL SECURITY;
CREATE POLICY "design components readable by authenticated" ON public.nexora_design_components
  FOR SELECT TO authenticated USING (status = 'active' OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "design components admin manage" ON public.nexora_design_components
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER nexora_design_components_touch BEFORE UPDATE ON public.nexora_design_components
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Version history
CREATE TABLE public.nexora_design_component_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  component_id UUID NOT NULL REFERENCES public.nexora_design_components(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  html TEXT NOT NULL,
  css TEXT,
  improvement_notes TEXT,
  ranking_score_at NUMERIC(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(component_id, version_number)
);
GRANT SELECT ON public.nexora_design_component_versions TO authenticated;
GRANT ALL ON public.nexora_design_component_versions TO service_role;
ALTER TABLE public.nexora_design_component_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "design versions read auth" ON public.nexora_design_component_versions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "design versions admin write" ON public.nexora_design_component_versions
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- External references
CREATE TABLE public.nexora_design_references (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  niche TEXT,
  category TEXT,
  screenshot_url TEXT,
  notes TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  quality_score NUMERIC(4,2) NOT NULL DEFAULT 8.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_design_references TO authenticated;
GRANT ALL ON public.nexora_design_references TO service_role;
ALTER TABLE public.nexora_design_references ENABLE ROW LEVEL SECURITY;
CREATE POLICY "design refs read auth" ON public.nexora_design_references
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "design refs admin write" ON public.nexora_design_references
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER nexora_design_references_touch BEFORE UPDATE ON public.nexora_design_references
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Usage tracking (feeds ranking)
CREATE TABLE public.nexora_design_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  component_id UUID NOT NULL REFERENCES public.nexora_design_components(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  project_id UUID,
  outcome TEXT, -- liked|disliked|published|reverted
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX nexora_design_usage_comp_idx ON public.nexora_design_usage(component_id);
GRANT SELECT, INSERT ON public.nexora_design_usage TO authenticated;
GRANT ALL ON public.nexora_design_usage TO service_role;
ALTER TABLE public.nexora_design_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "design usage owner read" ON public.nexora_design_usage
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "design usage owner insert" ON public.nexora_design_usage
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Function: top components by category + niche
CREATE OR REPLACE FUNCTION public.nexora_design_top(_category TEXT, _niche TEXT DEFAULT NULL, _limit INT DEFAULT 5)
RETURNS SETOF public.nexora_design_components
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT * FROM public.nexora_design_components
   WHERE status = 'active'
     AND category = _category
     AND (_niche IS NULL OR niche = _niche OR niche = 'generic' OR niche IS NULL)
   ORDER BY ranking_score DESC, priority ASC, usage_count DESC
   LIMIT _limit;
$$;
