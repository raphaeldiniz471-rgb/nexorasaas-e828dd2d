
CREATE TABLE public.nexora_learning_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  flow TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('success','failure','improvement','regression','benchmark_result')),
  reward_score NUMERIC NOT NULL DEFAULT 0,
  quality_score NUMERIC,
  semantic_score NUMERIC,
  final_score NUMERIC,
  issue_codes TEXT[] NOT NULL DEFAULT '{}',
  model TEXT,
  cost NUMERIC,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.nexora_learning_events TO service_role;
ALTER TABLE public.nexora_learning_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning_events_service_only" ON public.nexora_learning_events FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE INDEX idx_learning_events_brain ON public.nexora_learning_events(brain_name);
CREATE INDEX idx_learning_events_flow ON public.nexora_learning_events(flow);
CREATE INDEX idx_learning_events_type ON public.nexora_learning_events(event_type);
CREATE INDEX idx_learning_events_created ON public.nexora_learning_events(created_at DESC);
CREATE INDEX idx_learning_events_reward ON public.nexora_learning_events(reward_score DESC);

CREATE TABLE public.nexora_prompt_improvements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain TEXT NOT NULL,
  flow TEXT NOT NULL,
  current_version TEXT,
  suggestion TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  expected_gain NUMERIC,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','validating','approved','rejected','applied')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.nexora_prompt_improvements TO service_role;
ALTER TABLE public.nexora_prompt_improvements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "prompt_improvements_service_only" ON public.nexora_prompt_improvements FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE INDEX idx_prompt_improvements_brain ON public.nexora_prompt_improvements(brain);
CREATE INDEX idx_prompt_improvements_status ON public.nexora_prompt_improvements(status);
CREATE TRIGGER trg_prompt_improvements_updated
BEFORE UPDATE ON public.nexora_prompt_improvements
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.nexora_brain_knowledge (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain TEXT NOT NULL,
  category TEXT NOT NULL,
  context TEXT NOT NULL,
  pattern TEXT NOT NULL,
  success_rate NUMERIC NOT NULL DEFAULT 0,
  confidence NUMERIC NOT NULL DEFAULT 0.5,
  usage_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.nexora_brain_knowledge TO service_role;
ALTER TABLE public.nexora_brain_knowledge ENABLE ROW LEVEL SECURITY;
CREATE POLICY "brain_knowledge_service_only" ON public.nexora_brain_knowledge FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE UNIQUE INDEX idx_brain_knowledge_unique ON public.nexora_brain_knowledge(brain, category, context, pattern);
CREATE INDEX idx_brain_knowledge_brain ON public.nexora_brain_knowledge(brain);
CREATE INDEX idx_brain_knowledge_confidence ON public.nexora_brain_knowledge(confidence DESC);
CREATE TRIGGER trg_brain_knowledge_updated
BEFORE UPDATE ON public.nexora_brain_knowledge
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
