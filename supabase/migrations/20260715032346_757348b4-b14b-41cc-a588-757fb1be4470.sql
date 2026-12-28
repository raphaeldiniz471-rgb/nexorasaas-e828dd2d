
-- FASE 7.2 — AUTONOMOUS COGNITIVE KNOWLEDGE ENGINE

CREATE TABLE public.nexora_brain_concepts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  name text NOT NULL,
  description text,
  domain text NOT NULL DEFAULT 'general',
  importance numeric NOT NULL DEFAULT 0.5,
  confidence numeric NOT NULL DEFAULT 0.5,
  quality integer NOT NULL DEFAULT 0,
  usage_count integer NOT NULL DEFAULT 0,
  examples jsonb NOT NULL DEFAULT '[]'::jsonb,
  counter_examples jsonb NOT NULL DEFAULT '[]'::jsonb,
  keywords jsonb NOT NULL DEFAULT '[]'::jsonb,
  experience jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brain, name)
);
CREATE INDEX idx_nbc_brain_domain ON public.nexora_brain_concepts(brain, domain);
GRANT SELECT ON public.nexora_brain_concepts TO authenticated;
GRANT ALL ON public.nexora_brain_concepts TO service_role;
ALTER TABLE public.nexora_brain_concepts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbc_read" ON public.nexora_brain_concepts FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbc_srv" ON public.nexora_brain_concepts FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_concept_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  from_concept uuid NOT NULL REFERENCES public.nexora_brain_concepts(id) ON DELETE CASCADE,
  to_concept uuid NOT NULL REFERENCES public.nexora_brain_concepts(id) ON DELETE CASCADE,
  relation text NOT NULL,
  weight numeric NOT NULL DEFAULT 1,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brain, from_concept, to_concept, relation)
);
CREATE INDEX idx_nbcr_brain ON public.nexora_brain_concept_relations(brain, relation);
GRANT SELECT ON public.nexora_brain_concept_relations TO authenticated;
GRANT ALL ON public.nexora_brain_concept_relations TO service_role;
ALTER TABLE public.nexora_brain_concept_relations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbcr_read" ON public.nexora_brain_concept_relations FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbcr_srv" ON public.nexora_brain_concept_relations FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_knowledge_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  category text NOT NULL,
  name text NOT NULL,
  description text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  dependencies jsonb NOT NULL DEFAULT '[]'::jsonb,
  quality integer NOT NULL DEFAULT 0,
  usage_count integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brain, category, name, version)
);
CREATE INDEX idx_nbkb_brain_cat ON public.nexora_brain_knowledge_blocks(brain, category, status);
GRANT SELECT ON public.nexora_brain_knowledge_blocks TO authenticated;
GRANT ALL ON public.nexora_brain_knowledge_blocks TO service_role;
ALTER TABLE public.nexora_brain_knowledge_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbkb_read" ON public.nexora_brain_knowledge_blocks FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbkb_srv" ON public.nexora_brain_knowledge_blocks FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_reasoning_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  title text NOT NULL,
  domain text,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  outcome text,
  quality integer NOT NULL DEFAULT 0,
  approved boolean NOT NULL DEFAULT false,
  usage_count integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbrl_brain_domain ON public.nexora_brain_reasoning_library(brain, domain);
GRANT SELECT ON public.nexora_brain_reasoning_library TO authenticated;
GRANT ALL ON public.nexora_brain_reasoning_library TO service_role;
ALTER TABLE public.nexora_brain_reasoning_library ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbrl_read" ON public.nexora_brain_reasoning_library FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbrl_srv" ON public.nexora_brain_reasoning_library FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_decision_patterns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  context text,
  decision text NOT NULL,
  reason text,
  alternatives jsonb NOT NULL DEFAULT '[]'::jsonb,
  risks jsonb NOT NULL DEFAULT '[]'::jsonb,
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  outcome text,
  quality integer NOT NULL DEFAULT 0,
  usage_count integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbdp_brain ON public.nexora_brain_decision_patterns(brain, quality DESC);
GRANT SELECT ON public.nexora_brain_decision_patterns TO authenticated;
GRANT ALL ON public.nexora_brain_decision_patterns TO service_role;
ALTER TABLE public.nexora_brain_decision_patterns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbdp_read" ON public.nexora_brain_decision_patterns FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbdp_srv" ON public.nexora_brain_decision_patterns FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_problem_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  title text NOT NULL,
  cause text,
  context text,
  frequency integer NOT NULL DEFAULT 1,
  impact integer NOT NULL DEFAULT 0,
  difficulty integer NOT NULL DEFAULT 0,
  keywords jsonb NOT NULL DEFAULT '[]'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brain, title)
);
CREATE INDEX idx_nbpl_brain ON public.nexora_brain_problem_library(brain, frequency DESC);
GRANT SELECT ON public.nexora_brain_problem_library TO authenticated;
GRANT ALL ON public.nexora_brain_problem_library TO service_role;
ALTER TABLE public.nexora_brain_problem_library ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbpl_read" ON public.nexora_brain_problem_library FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbpl_srv" ON public.nexora_brain_problem_library FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_solution_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  problem_id uuid REFERENCES public.nexora_brain_problem_library(id) ON DELETE SET NULL,
  name text NOT NULL,
  prerequisites jsonb NOT NULL DEFAULT '[]'::jsonb,
  pros jsonb NOT NULL DEFAULT '[]'::jsonb,
  cons jsonb NOT NULL DEFAULT '[]'::jsonb,
  quality integer NOT NULL DEFAULT 0,
  reuse_rate numeric NOT NULL DEFAULT 0,
  avg_time_ms integer NOT NULL DEFAULT 0,
  works_when jsonb NOT NULL DEFAULT '[]'::jsonb,
  fails_when jsonb NOT NULL DEFAULT '[]'::jsonb,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbsl_brain ON public.nexora_brain_solution_library(brain, quality DESC);
GRANT SELECT ON public.nexora_brain_solution_library TO authenticated;
GRANT ALL ON public.nexora_brain_solution_library TO service_role;
ALTER TABLE public.nexora_brain_solution_library ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbsl_read" ON public.nexora_brain_solution_library FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbsl_srv" ON public.nexora_brain_solution_library FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_generalizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  abstraction text NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  domain text,
  confidence numeric NOT NULL DEFAULT 0.5,
  quality integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brain, abstraction)
);
CREATE INDEX idx_nbg_brain ON public.nexora_brain_generalizations(brain, status);
GRANT SELECT ON public.nexora_brain_generalizations TO authenticated;
GRANT ALL ON public.nexora_brain_generalizations TO service_role;
ALTER TABLE public.nexora_brain_generalizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbg_read" ON public.nexora_brain_generalizations FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbg_srv" ON public.nexora_brain_generalizations FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TRIGGER trg_nbc_touch BEFORE UPDATE ON public.nexora_brain_concepts FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbkb_touch BEFORE UPDATE ON public.nexora_brain_knowledge_blocks FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbpl_touch BEFORE UPDATE ON public.nexora_brain_problem_library FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbsl_touch BEFORE UPDATE ON public.nexora_brain_solution_library FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbg_touch BEFORE UPDATE ON public.nexora_brain_generalizations FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
