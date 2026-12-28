CREATE TABLE public.saas_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  version integer NOT NULL,
  environment text NOT NULL DEFAULT 'development',
  status text NOT NULL DEFAULT 'draft',
  build_hash text,
  runtime_version text,
  schema_version integer,
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  gates jsonb NOT NULL DEFAULT '{}'::jsonb,
  rollback_of integer,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (project_id, version)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_releases TO authenticated;
GRANT ALL ON public.saas_releases TO service_role;
ALTER TABLE public.saas_releases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_releases_tenant" ON public.saas_releases FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()))
  WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()));
CREATE INDEX saas_releases_project_idx ON public.saas_releases (project_id, version DESC);
CREATE INDEX saas_releases_tenant_idx ON public.saas_releases (tenant_id);
CREATE TRIGGER saas_releases_touch BEFORE UPDATE ON public.saas_releases
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.saas_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  domain text NOT NULL UNIQUE,
  kind text NOT NULL DEFAULT 'nexora_subdomain',
  is_primary boolean NOT NULL DEFAULT false,
  verification_status text NOT NULL DEFAULT 'pending',
  verification_token text NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  ssl_status text NOT NULL DEFAULT 'pending',
  last_checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_domains TO authenticated;
GRANT ALL ON public.saas_domains TO service_role;
ALTER TABLE public.saas_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_domains_tenant" ON public.saas_domains FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()))
  WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()));
CREATE INDEX saas_domains_project_idx ON public.saas_domains (project_id);
CREATE TRIGGER saas_domains_touch BEFORE UPDATE ON public.saas_domains
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.saas_operation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  release_id uuid,
  operation text NOT NULL,
  status text NOT NULL DEFAULT 'info',
  message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.saas_operation_logs TO authenticated;
GRANT ALL ON public.saas_operation_logs TO service_role;
ALTER TABLE public.saas_operation_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_operation_logs_tenant_read" ON public.saas_operation_logs FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()));
CREATE POLICY "saas_operation_logs_tenant_write" ON public.saas_operation_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()));
CREATE INDEX saas_operation_logs_project_idx ON public.saas_operation_logs (project_id, created_at DESC);
CREATE INDEX saas_operation_logs_release_idx ON public.saas_operation_logs (release_id);

ALTER TABLE public.saas_health_checks
  ADD COLUMN IF NOT EXISTS release_id uuid,
  ADD COLUMN IF NOT EXISTS errors jsonb NOT NULL DEFAULT '[]'::jsonb;