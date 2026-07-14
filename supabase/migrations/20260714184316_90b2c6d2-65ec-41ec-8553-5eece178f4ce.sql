-- Brain Registry
CREATE TABLE public.nexora_brain_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brain_name TEXT NOT NULL,
  flow TEXT NOT NULL,
  purpose TEXT NOT NULL,
  input_type TEXT NOT NULL DEFAULT 'text',
  output_type TEXT NOT NULL DEFAULT 'text',
  quality_profile TEXT NOT NULL DEFAULT 'normal',
  active BOOLEAN NOT NULL DEFAULT true,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brain_name, flow)
);
CREATE INDEX idx_nx_brain_registry_flow ON public.nexora_brain_registry(flow);
CREATE INDEX idx_nx_brain_registry_active ON public.nexora_brain_registry(active);
GRANT ALL ON public.nexora_brain_registry TO service_role;
ALTER TABLE public.nexora_brain_registry ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role manages brain registry"
  ON public.nexora_brain_registry FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
CREATE TRIGGER trg_nx_brain_registry_updated_at
  BEFORE UPDATE ON public.nexora_brain_registry
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Cost Tracking
CREATE TABLE public.nexora_ai_cost_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flow TEXT NOT NULL,
  brain TEXT,
  model TEXT NOT NULL,
  tokens_input INTEGER NOT NULL DEFAULT 0,
  tokens_output INTEGER NOT NULL DEFAULT 0,
  estimated_cost NUMERIC NOT NULL DEFAULT 0,
  quality_score NUMERIC,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_nx_ai_cost_flow ON public.nexora_ai_cost_tracking(flow);
CREATE INDEX idx_nx_ai_cost_model ON public.nexora_ai_cost_tracking(model);
CREATE INDEX idx_nx_ai_cost_created_at ON public.nexora_ai_cost_tracking(created_at DESC);
GRANT ALL ON public.nexora_ai_cost_tracking TO service_role;
ALTER TABLE public.nexora_ai_cost_tracking ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role manages ai cost tracking"
  ON public.nexora_ai_cost_tracking FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Decision Logs
CREATE TABLE public.nexora_ai_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flow TEXT NOT NULL,
  decision TEXT NOT NULL,
  reason TEXT,
  model_selected TEXT,
  profile_selected TEXT,
  complexity TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_nx_ai_decisions_flow ON public.nexora_ai_decisions(flow);
CREATE INDEX idx_nx_ai_decisions_created_at ON public.nexora_ai_decisions(created_at DESC);
GRANT ALL ON public.nexora_ai_decisions TO service_role;
ALTER TABLE public.nexora_ai_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role manages ai decisions"
  ON public.nexora_ai_decisions FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');