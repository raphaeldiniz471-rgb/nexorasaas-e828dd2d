
-- FASE 7.1 — COGNITIVE CORE

CREATE TABLE public.nexora_brain_cognitive_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  flow text,
  execution_ref text,
  perception jsonb NOT NULL DEFAULT '{}'::jsonb,
  attention jsonb NOT NULL DEFAULT '{}'::jsonb,
  working_memory jsonb NOT NULL DEFAULT '{}'::jsonb,
  goals jsonb NOT NULL DEFAULT '[]'::jsonb,
  plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  reasoning jsonb NOT NULL DEFAULT '[]'::jsonb,
  decision jsonb NOT NULL DEFAULT '{}'::jsonb,
  verification jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric NOT NULL DEFAULT 0,
  fallback_used boolean NOT NULL DEFAULT false,
  duration_ms integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbcs_brain ON public.nexora_brain_cognitive_state(brain, created_at DESC);
GRANT SELECT ON public.nexora_brain_cognitive_state TO authenticated;
GRANT ALL ON public.nexora_brain_cognitive_state TO service_role;
ALTER TABLE public.nexora_brain_cognitive_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbcs_read_auth" ON public.nexora_brain_cognitive_state FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbcs_srv_all" ON public.nexora_brain_cognitive_state FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_perceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  execution_ref text,
  intent text,
  domain text,
  priority integer NOT NULL DEFAULT 0,
  risk integer NOT NULL DEFAULT 0,
  complexity integer NOT NULL DEFAULT 0,
  subtasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbp_brain ON public.nexora_brain_perceptions(brain, created_at DESC);
GRANT SELECT ON public.nexora_brain_perceptions TO authenticated;
GRANT ALL ON public.nexora_brain_perceptions TO service_role;
ALTER TABLE public.nexora_brain_perceptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbp_read_auth" ON public.nexora_brain_perceptions FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbp_srv_all" ON public.nexora_brain_perceptions FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_plans_internal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  execution_ref text,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  dependencies jsonb NOT NULL DEFAULT '[]'::jsonb,
  priority integer NOT NULL DEFAULT 0,
  quality integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbpi_brain ON public.nexora_brain_plans_internal(brain, created_at DESC);
GRANT SELECT ON public.nexora_brain_plans_internal TO authenticated;
GRANT ALL ON public.nexora_brain_plans_internal TO service_role;
ALTER TABLE public.nexora_brain_plans_internal ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbpi_read_auth" ON public.nexora_brain_plans_internal FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbpi_srv_all" ON public.nexora_brain_plans_internal FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  execution_ref text,
  choice text NOT NULL,
  reason text,
  confidence numeric NOT NULL DEFAULT 0,
  alternatives jsonb NOT NULL DEFAULT '[]'::jsonb,
  risks jsonb NOT NULL DEFAULT '[]'::jsonb,
  impact integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbd_brain ON public.nexora_brain_decisions(brain, created_at DESC);
GRANT SELECT ON public.nexora_brain_decisions TO authenticated;
GRANT ALL ON public.nexora_brain_decisions TO service_role;
ALTER TABLE public.nexora_brain_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbd_read_auth" ON public.nexora_brain_decisions FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbd_srv_all" ON public.nexora_brain_decisions FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL,
  execution_ref text,
  resolves_problem boolean NOT NULL DEFAULT false,
  has_conflict boolean NOT NULL DEFAULT false,
  has_inconsistency boolean NOT NULL DEFAULT false,
  better_alternative boolean NOT NULL DEFAULT false,
  notes jsonb NOT NULL DEFAULT '[]'::jsonb,
  score integer NOT NULL DEFAULT 0,
  passed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbv_brain ON public.nexora_brain_verifications(brain, created_at DESC);
GRANT SELECT ON public.nexora_brain_verifications TO authenticated;
GRANT ALL ON public.nexora_brain_verifications TO service_role;
ALTER TABLE public.nexora_brain_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbv_read_auth" ON public.nexora_brain_verifications FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbv_srv_all" ON public.nexora_brain_verifications FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_conflicts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL,
  participants jsonb NOT NULL DEFAULT '[]'::jsonb,
  positions jsonb NOT NULL DEFAULT '[]'::jsonb,
  winner text,
  justification text,
  score numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'resolved',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_nbcf_topic ON public.nexora_brain_conflicts(topic, created_at DESC);
GRANT SELECT ON public.nexora_brain_conflicts TO authenticated;
GRANT ALL ON public.nexora_brain_conflicts TO service_role;
ALTER TABLE public.nexora_brain_conflicts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbcf_read_auth" ON public.nexora_brain_conflicts FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbcf_srv_all" ON public.nexora_brain_conflicts FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE public.nexora_brain_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brain text NOT NULL UNIQUE,
  reasoning_depth numeric NOT NULL DEFAULT 0,
  planning_quality numeric NOT NULL DEFAULT 0,
  decision_quality numeric NOT NULL DEFAULT 0,
  attention_score numeric NOT NULL DEFAULT 0,
  working_memory_efficiency numeric NOT NULL DEFAULT 0,
  verification_rate numeric NOT NULL DEFAULT 0,
  native_resolution_rate numeric NOT NULL DEFAULT 0,
  fallback_rate numeric NOT NULL DEFAULT 0,
  confidence_average numeric NOT NULL DEFAULT 0,
  goal_completion_rate numeric NOT NULL DEFAULT 0,
  executions integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nexora_brain_metrics TO authenticated;
GRANT ALL ON public.nexora_brain_metrics TO service_role;
ALTER TABLE public.nexora_brain_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nbm_read_auth" ON public.nexora_brain_metrics FOR SELECT TO authenticated USING (true);
CREATE POLICY "nbm_srv_all" ON public.nexora_brain_metrics FOR ALL TO service_role USING (true) WITH CHECK (true);
