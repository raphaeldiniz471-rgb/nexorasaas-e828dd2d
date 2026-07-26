CREATE TABLE public.saas_component_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid,
  organization_id uuid NOT NULL,
  saas_user_id uuid,
  page text,
  component text NOT NULL,
  flow text,
  module text,
  sentiment text NOT NULL DEFAULT 'positive',
  reasons text[] NOT NULL DEFAULT '{}',
  comment text,
  version text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.saas_component_feedback TO authenticated;
GRANT ALL ON public.saas_component_feedback TO service_role;
ALTER TABLE public.saas_component_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant members read feedback" ON public.saas_component_feedback FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE POLICY "tenant members write feedback" ON public.saas_component_feedback FOR INSERT TO authenticated WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX idx_saas_feedback_project ON public.saas_component_feedback(project_id, created_at DESC);

CREATE TABLE public.saas_usage_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid,
  organization_id uuid NOT NULL,
  kind text NOT NULL,
  target text NOT NULL,
  value numeric NOT NULL DEFAULT 1,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.saas_usage_signals TO authenticated;
GRANT ALL ON public.saas_usage_signals TO service_role;
ALTER TABLE public.saas_usage_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant members read usage" ON public.saas_usage_signals FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE POLICY "tenant members write usage" ON public.saas_usage_signals FOR INSERT TO authenticated WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX idx_saas_usage_project ON public.saas_usage_signals(project_id, created_at DESC);

CREATE TABLE public.saas_health_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid,
  organization_id uuid NOT NULL,
  score numeric NOT NULL DEFAULT 0,
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.saas_health_snapshots TO authenticated;
GRANT ALL ON public.saas_health_snapshots TO service_role;
ALTER TABLE public.saas_health_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant members read health" ON public.saas_health_snapshots FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX idx_saas_health_project ON public.saas_health_snapshots(project_id, created_at DESC);

CREATE TABLE public.saas_evolution_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid,
  organization_id uuid NOT NULL,
  title text NOT NULL,
  why text NOT NULL,
  evidence text[] NOT NULL DEFAULT '{}',
  priority text NOT NULL DEFAULT 'medium',
  responsible_agent text NOT NULL DEFAULT 'ui_composer',
  impact text,
  status text NOT NULL DEFAULT 'proposed',
  audit jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.saas_evolution_recommendations TO authenticated;
GRANT ALL ON public.saas_evolution_recommendations TO service_role;
ALTER TABLE public.saas_evolution_recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant members read evolution" ON public.saas_evolution_recommendations FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX idx_saas_evolution_project ON public.saas_evolution_recommendations(project_id, created_at DESC);
CREATE TRIGGER trg_saas_evolution_touch BEFORE UPDATE ON public.saas_evolution_recommendations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();