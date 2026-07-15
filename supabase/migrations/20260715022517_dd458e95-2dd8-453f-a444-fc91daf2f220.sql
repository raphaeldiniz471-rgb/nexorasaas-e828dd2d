
CREATE TABLE public.nexora_brain_inferences (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  task text NOT NULL,
  master_plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  participating_brains text[] NOT NULL DEFAULT ARRAY[]::text[],
  specialist_outputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  final_response jsonb,
  status text NOT NULL DEFAULT 'pending',
  quality_score numeric,
  latency_ms integer,
  error text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_inferences TO authenticated;
GRANT ALL ON public.nexora_brain_inferences TO service_role;
ALTER TABLE public.nexora_brain_inferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own inferences read" ON public.nexora_brain_inferences
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE INDEX idx_brain_inferences_user ON public.nexora_brain_inferences(user_id, created_at DESC);
CREATE TRIGGER trg_brain_inferences_updated BEFORE UPDATE ON public.nexora_brain_inferences
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.nexora_brain_knowledge_graph (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source_brain text NOT NULL,
  target_brain text NOT NULL,
  relation text NOT NULL DEFAULT 'uses',
  weight numeric NOT NULL DEFAULT 1,
  observations integer NOT NULL DEFAULT 1,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(source_brain, target_brain, relation)
);
GRANT SELECT ON public.nexora_brain_knowledge_graph TO authenticated;
GRANT ALL ON public.nexora_brain_knowledge_graph TO service_role;
ALTER TABLE public.nexora_brain_knowledge_graph ENABLE ROW LEVEL SECURITY;
CREATE POLICY "graph read all authenticated" ON public.nexora_brain_knowledge_graph
  FOR SELECT TO authenticated USING (true);
CREATE TRIGGER trg_brain_kg_updated BEFORE UPDATE ON public.nexora_brain_knowledge_graph
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.nexora_brain_confidence (
  brain_name text NOT NULL PRIMARY KEY,
  specialty text,
  confidence_score numeric NOT NULL DEFAULT 0.5,
  success_count integer NOT NULL DEFAULT 0,
  failure_count integer NOT NULL DEFAULT 0,
  avg_quality numeric NOT NULL DEFAULT 0,
  usage_count integer NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_confidence TO authenticated;
GRANT ALL ON public.nexora_brain_confidence TO service_role;
ALTER TABLE public.nexora_brain_confidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "confidence read all authenticated" ON public.nexora_brain_confidence
  FOR SELECT TO authenticated USING (true);
CREATE TRIGGER trg_brain_confidence_updated BEFORE UPDATE ON public.nexora_brain_confidence
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
