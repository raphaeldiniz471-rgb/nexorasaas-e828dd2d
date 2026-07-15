
-- FASE 7.0 — SELF PROGRAMMING ARCHITECTURE

CREATE TABLE public.nexora_brain_self_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  flow text,
  execution_ref text,
  did_well jsonb NOT NULL DEFAULT '[]'::jsonb,
  did_wrong jsonb NOT NULL DEFAULT '[]'::jsonb,
  could_improve jsonb NOT NULL DEFAULT '[]'::jsonb,
  lessons jsonb NOT NULL DEFAULT '[]'::jsonb,
  repeated_errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  wasted_knowledge jsonb NOT NULL DEFAULT '[]'::jsonb,
  reusable_hits jsonb NOT NULL DEFAULT '[]'::jsonb,
  score integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbsa_brain ON public.nexora_brain_self_analysis(brain, created_at DESC);
GRANT SELECT ON public.nexora_brain_self_analysis TO authenticated;
GRANT ALL ON public.nexora_brain_self_analysis TO service_role;
ALTER TABLE public.nexora_brain_self_analysis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbsa_read_auth" ON public.nexora_brain_self_analysis FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbsa_srv_all" ON public.nexora_brain_self_analysis FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  kind text NOT NULL,
  finding text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  frequency integer NOT NULL DEFAULT 1,
  impact integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbr_brain_kind ON public.nexora_brain_reflections(brain, kind, status);
GRANT SELECT ON public.nexora_brain_reflections TO authenticated;
GRANT ALL ON public.nexora_brain_reflections TO service_role;
ALTER TABLE public.nexora_brain_reflections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbr_read_auth" ON public.nexora_brain_reflections FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbr_srv_all" ON public.nexora_brain_reflections FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_strategies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  name text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'strategy',
  version integer NOT NULL DEFAULT 1,
  rationale text,
  quality numeric NOT NULL DEFAULT 0,
  speed numeric NOT NULL DEFAULT 0,
  precision numeric NOT NULL DEFAULT 0,
  reuse numeric NOT NULL DEFAULT 0,
  innovation numeric NOT NULL DEFAULT 0,
  success_count integer NOT NULL DEFAULT 0,
  failure_count integer NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  cost numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbs_brain_status ON public.nexora_brain_strategies(brain, status);
GRANT SELECT ON public.nexora_brain_strategies TO authenticated;
GRANT ALL ON public.nexora_brain_strategies TO service_role;
ALTER TABLE public.nexora_brain_strategies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbs_read_auth" ON public.nexora_brain_strategies FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbs_srv_all" ON public.nexora_brain_strategies FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_refactors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  target text NOT NULL,
  suggestion text NOT NULL,
  reason text,
  impact integer NOT NULL DEFAULT 0,
  risk integer NOT NULL DEFAULT 0,
  rollback text,
  simulation jsonb NOT NULL DEFAULT '{}'::jsonb,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbref_brain_status ON public.nexora_brain_refactors(brain, status);
GRANT SELECT ON public.nexora_brain_refactors TO authenticated;
GRANT ALL ON public.nexora_brain_refactors TO service_role;
ALTER TABLE public.nexora_brain_refactors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbref_read_auth" ON public.nexora_brain_refactors FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbref_srv_all" ON public.nexora_brain_refactors FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_improvement_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  phase text NOT NULL,
  observation jsonb NOT NULL DEFAULT '{}'::jsonb,
  thought jsonb NOT NULL DEFAULT '{}'::jsonb,
  reflection jsonb NOT NULL DEFAULT '{}'::jsonb,
  improvement jsonb NOT NULL DEFAULT '{}'::jsonb,
  simulation jsonb NOT NULL DEFAULT '{}'::jsonb,
  validation jsonb NOT NULL DEFAULT '{}'::jsonb,
  learned jsonb NOT NULL DEFAULT '{}'::jsonb,
  score integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbic_brain ON public.nexora_brain_improvement_cycles(brain, created_at DESC);
GRANT SELECT ON public.nexora_brain_improvement_cycles TO authenticated;
GRANT ALL ON public.nexora_brain_improvement_cycles TO service_role;
ALTER TABLE public.nexora_brain_improvement_cycles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbic_read_auth" ON public.nexora_brain_improvement_cycles FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbic_srv_all" ON public.nexora_brain_improvement_cycles FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_self_programming (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  action text NOT NULL,
  summary text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  justification text,
  confidence numeric NOT NULL DEFAULT 0,
  impact integer NOT NULL DEFAULT 0,
  risk integer NOT NULL DEFAULT 0,
  rollback text,
  status text NOT NULL DEFAULT 'proposed',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbsp_brain_status ON public.nexora_brain_self_programming(brain, status, created_at DESC);
GRANT SELECT ON public.nexora_brain_self_programming TO authenticated;
GRANT ALL ON public.nexora_brain_self_programming TO service_role;
ALTER TABLE public.nexora_brain_self_programming ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbsp_read_auth" ON public.nexora_brain_self_programming FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbsp_srv_all" ON public.nexora_brain_self_programming FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_reasoning_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL,
  description text,
  definition jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  quality numeric NOT NULL DEFAULT 0,
  speed numeric NOT NULL DEFAULT 0,
  precision numeric NOT NULL DEFAULT 0,
  reuse numeric NOT NULL DEFAULT 0,
  innovation numeric NOT NULL DEFAULT 0,
  success_count integer NOT NULL DEFAULT 0,
  failure_count integer NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  cost numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'proposed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbrm_brain_kind ON public.nexora_brain_reasoning_models(brain, kind, status);
GRANT SELECT ON public.nexora_brain_reasoning_models TO authenticated;
GRANT ALL ON public.nexora_brain_reasoning_models TO service_role;
ALTER TABLE public.nexora_brain_reasoning_models ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbrm_read_auth" ON public.nexora_brain_reasoning_models FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbrm_srv_all" ON public.nexora_brain_reasoning_models FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_meta_strategies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  dimension text NOT NULL,
  finding text NOT NULL,
  best_option text,
  worst_option text,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  samples integer NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbms_brain_dim ON public.nexora_brain_meta_strategies(brain, dimension);
GRANT SELECT ON public.nexora_brain_meta_strategies TO authenticated;
GRANT ALL ON public.nexora_brain_meta_strategies TO service_role;
ALTER TABLE public.nexora_brain_meta_strategies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbms_read_auth" ON public.nexora_brain_meta_strategies FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbms_srv_all" ON public.nexora_brain_meta_strategies FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.touch_nbsp_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_nbr_touch BEFORE UPDATE ON public.nexora_brain_reflections FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbs_touch BEFORE UPDATE ON public.nexora_brain_strategies FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbref_touch BEFORE UPDATE ON public.nexora_brain_refactors FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbic_touch BEFORE UPDATE ON public.nexora_brain_improvement_cycles FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbsp_touch BEFORE UPDATE ON public.nexora_brain_self_programming FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbrm_touch BEFORE UPDATE ON public.nexora_brain_reasoning_models FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
CREATE TRIGGER trg_nbms_touch BEFORE UPDATE ON public.nexora_brain_meta_strategies FOR EACH ROW EXECUTE FUNCTION public.touch_nbsp_updated_at();
