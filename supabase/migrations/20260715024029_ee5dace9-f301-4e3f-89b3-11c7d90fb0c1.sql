
CREATE TABLE public.nexora_brain_reasoning_traces (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  task TEXT NOT NULL,
  problem TEXT,
  parts JSONB NOT NULL DEFAULT '[]'::jsonb,
  gaps JSONB NOT NULL DEFAULT '[]'::jsonb,
  alternatives JSONB NOT NULL DEFAULT '[]'::jsonb,
  chosen JSONB,
  justification TEXT,
  confidence NUMERIC NOT NULL DEFAULT 0.5,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_reasoning_brain ON public.nexora_brain_reasoning_traces(brain_name, created_at DESC);
GRANT SELECT ON public.nexora_brain_reasoning_traces TO authenticated;
GRANT ALL ON public.nexora_brain_reasoning_traces TO service_role;
ALTER TABLE public.nexora_brain_reasoning_traces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reasoning readable" ON public.nexora_brain_reasoning_traces FOR SELECT TO authenticated USING (true);

CREATE TABLE public.nexora_brain_hypotheses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  reasoning_trace_id UUID REFERENCES public.nexora_brain_reasoning_traces(id) ON DELETE SET NULL,
  objective TEXT NOT NULL,
  premises JSONB NOT NULL DEFAULT '[]'::jsonb,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  pros JSONB NOT NULL DEFAULT '[]'::jsonb,
  cons JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence NUMERIC NOT NULL DEFAULT 0.5,
  impact NUMERIC NOT NULL DEFAULT 0.5,
  complexity NUMERIC NOT NULL DEFAULT 0.5,
  success_probability NUMERIC NOT NULL DEFAULT 0.5,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','simulated','approved','rejected','archived')),
  simulation JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_hypotheses_brain ON public.nexora_brain_hypotheses(brain_name, status);
GRANT SELECT ON public.nexora_brain_hypotheses TO authenticated;
GRANT ALL ON public.nexora_brain_hypotheses TO service_role;
ALTER TABLE public.nexora_brain_hypotheses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "hypotheses readable" ON public.nexora_brain_hypotheses FOR SELECT TO authenticated USING (true);

CREATE TABLE public.nexora_brain_knowledge_candidates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL,
  hypothesis_id UUID REFERENCES public.nexora_brain_hypotheses(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('component','pattern','template','rule','heuristic','flow','structure')),
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  origin TEXT,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  simulation JSONB NOT NULL DEFAULT '{}'::jsonb,
  used_components UUID[] NOT NULL DEFAULT '{}',
  risks JSONB NOT NULL DEFAULT '[]'::jsonb,
  rollback_ref TEXT,
  quality NUMERIC NOT NULL DEFAULT 0.5,
  confidence NUMERIC NOT NULL DEFAULT 0.5,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','simulating','approved','rejected','promoted','archived')),
  promoted_ref UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_candidates_brain ON public.nexora_brain_knowledge_candidates(brain_name, status);
GRANT SELECT ON public.nexora_brain_knowledge_candidates TO authenticated;
GRANT ALL ON public.nexora_brain_knowledge_candidates TO service_role;
ALTER TABLE public.nexora_brain_knowledge_candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "candidates readable" ON public.nexora_brain_knowledge_candidates FOR SELECT TO authenticated USING (true);

CREATE TABLE public.nexora_brain_autonomy (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brain_name TEXT NOT NULL UNIQUE,
  specialization NUMERIC NOT NULL DEFAULT 0.5,
  creativity NUMERIC NOT NULL DEFAULT 0.3,
  precision NUMERIC NOT NULL DEFAULT 0.5,
  reuse NUMERIC NOT NULL DEFAULT 0.3,
  discovery NUMERIC NOT NULL DEFAULT 0.2,
  learning NUMERIC NOT NULL DEFAULT 0.3,
  collaboration NUMERIC NOT NULL DEFAULT 0.3,
  independence NUMERIC NOT NULL DEFAULT 0.2,
  autonomy_score NUMERIC NOT NULL DEFAULT 0.3,
  freedom_level TEXT NOT NULL DEFAULT 'restricted' CHECK (freedom_level IN ('restricted','supervised','trusted','autonomous')),
  hypotheses_created INTEGER NOT NULL DEFAULT 0,
  hypotheses_approved INTEGER NOT NULL DEFAULT 0,
  hypotheses_rejected INTEGER NOT NULL DEFAULT 0,
  candidates_promoted INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_autonomy TO authenticated;
GRANT ALL ON public.nexora_brain_autonomy TO service_role;
ALTER TABLE public.nexora_brain_autonomy ENABLE ROW LEVEL SECURITY;
CREATE POLICY "autonomy readable" ON public.nexora_brain_autonomy FOR SELECT TO authenticated USING (true);
