
CREATE TABLE public.saas_observability_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  event_type text NOT NULL DEFAULT 'info',
  severity text NOT NULL DEFAULT 'info',
  source text NOT NULL DEFAULT 'runtime',
  message text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  runtime_trace_id text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.saas_observability_events TO authenticated;
GRANT ALL ON public.saas_observability_events TO service_role;
ALTER TABLE public.saas_observability_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "obs_events_tenant_read" ON public.saas_observability_events FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE POLICY "obs_events_tenant_insert" ON public.saas_observability_events FOR INSERT TO authenticated WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX saas_obs_events_org_idx ON public.saas_observability_events (organization_id);
CREATE INDEX saas_obs_events_project_idx ON public.saas_observability_events (project_id);
CREATE INDEX saas_obs_events_severity_idx ON public.saas_observability_events (severity);
CREATE INDEX saas_obs_events_created_idx ON public.saas_observability_events (created_at DESC);
CREATE INDEX saas_obs_events_trace_idx ON public.saas_observability_events (runtime_trace_id);

CREATE TABLE public.saas_error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  error_code text NOT NULL DEFAULT 'UNKNOWN',
  stack text,
  component text,
  route text,
  runtime_trace_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.saas_error_logs TO authenticated;
GRANT ALL ON public.saas_error_logs TO service_role;
ALTER TABLE public.saas_error_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "error_logs_tenant_read" ON public.saas_error_logs FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE POLICY "error_logs_tenant_insert" ON public.saas_error_logs FOR INSERT TO authenticated WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX saas_error_logs_org_idx ON public.saas_error_logs (organization_id);
CREATE INDEX saas_error_logs_project_idx ON public.saas_error_logs (project_id);
CREATE INDEX saas_error_logs_created_idx ON public.saas_error_logs (created_at DESC);
CREATE INDEX saas_error_logs_trace_idx ON public.saas_error_logs (runtime_trace_id);

CREATE TABLE public.saas_health_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'unknown',
  database_status text NOT NULL DEFAULT 'unknown',
  runtime_status text NOT NULL DEFAULT 'unknown',
  frontend_status text NOT NULL DEFAULT 'unknown',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  latency integer NOT NULL DEFAULT 0,
  last_check timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.saas_health_checks TO authenticated;
GRANT ALL ON public.saas_health_checks TO service_role;
ALTER TABLE public.saas_health_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "health_checks_tenant_read" ON public.saas_health_checks FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE POLICY "health_checks_tenant_insert" ON public.saas_health_checks FOR INSERT TO authenticated WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX saas_health_checks_project_idx ON public.saas_health_checks (project_id, last_check DESC);

CREATE TABLE public.saas_deployments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  release_id text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'building',
  spec_snapshot jsonb,
  gates jsonb NOT NULL DEFAULT '{}'::jsonb,
  rollback_version integer,
  rollback_reason text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.saas_deployments TO authenticated;
GRANT ALL ON public.saas_deployments TO service_role;
ALTER TABLE public.saas_deployments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "deployments_tenant_read" ON public.saas_deployments FOR SELECT TO authenticated USING (public.is_tenant_member(organization_id, auth.uid()));
CREATE POLICY "deployments_tenant_write" ON public.saas_deployments FOR INSERT TO authenticated WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE POLICY "deployments_tenant_update" ON public.saas_deployments FOR UPDATE TO authenticated USING (public.is_tenant_member(organization_id, auth.uid())) WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE UNIQUE INDEX saas_deployments_project_version_uidx ON public.saas_deployments (project_id, version);
CREATE UNIQUE INDEX saas_deployments_release_uidx ON public.saas_deployments (release_id);
CREATE INDEX saas_deployments_project_idx ON public.saas_deployments (project_id, created_at DESC);
CREATE TRIGGER saas_deployments_touch BEFORE UPDATE ON public.saas_deployments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.saas_alert_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id uuid,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'error_rate',
  threshold integer NOT NULL DEFAULT 5,
  window_minutes integer NOT NULL DEFAULT 10,
  severity text NOT NULL DEFAULT 'warning',
  enabled boolean NOT NULL DEFAULT true,
  last_triggered_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_alert_rules TO authenticated;
GRANT ALL ON public.saas_alert_rules TO service_role;
ALTER TABLE public.saas_alert_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "alert_rules_tenant_all" ON public.saas_alert_rules FOR ALL TO authenticated USING (public.is_tenant_member(organization_id, auth.uid())) WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));
CREATE INDEX saas_alert_rules_org_idx ON public.saas_alert_rules (organization_id);
CREATE TRIGGER saas_alert_rules_touch BEFORE UPDATE ON public.saas_alert_rules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
