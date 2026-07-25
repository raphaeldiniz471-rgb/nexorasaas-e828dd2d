-- 1) Ambientes isolados
CREATE TABLE IF NOT EXISTS public.saas_environments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  kind TEXT NOT NULL DEFAULT 'production',
  environment_key TEXT NOT NULL,
  is_sandbox BOOLEAN NOT NULL DEFAULT false,
  source_environment_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, environment_key)
);
GRANT SELECT ON public.saas_environments TO authenticated;
GRANT ALL ON public.saas_environments TO service_role;
ALTER TABLE public.saas_environments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "env_member_read" ON public.saas_environments FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()));
CREATE TRIGGER saas_environments_touch BEFORE UPDATE ON public.saas_environments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.saas_records ADD COLUMN IF NOT EXISTS environment_id TEXT NOT NULL DEFAULT 'production';
ALTER TABLE public.saas_users ADD COLUMN IF NOT EXISTS environment_id TEXT NOT NULL DEFAULT 'production';
CREATE INDEX IF NOT EXISTS saas_records_env_idx ON public.saas_records (environment_id);
CREATE INDEX IF NOT EXISTS saas_users_env_idx ON public.saas_users (environment_id);

-- 2) Roteamento real por domínio
CREATE TABLE IF NOT EXISTS public.saas_domain_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL UNIQUE,
  project_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  active_release_id UUID,
  environment_id TEXT NOT NULL DEFAULT 'production',
  status TEXT NOT NULL DEFAULT 'pending',
  ssl_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.saas_domain_routes TO authenticated;
GRANT ALL ON public.saas_domain_routes TO service_role;
ALTER TABLE public.saas_domain_routes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "domain_routes_member_read" ON public.saas_domain_routes FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()));
CREATE TRIGGER saas_domain_routes_touch BEFORE UPDATE ON public.saas_domain_routes
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 3) Autoridade de promoção
CREATE TABLE IF NOT EXISTS public.release_approval_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  release_id UUID,
  approver_id UUID,
  approver_role TEXT,
  action TEXT NOT NULL,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.release_approval_logs TO authenticated;
GRANT ALL ON public.release_approval_logs TO service_role;
ALTER TABLE public.release_approval_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "release_approvals_member_read" ON public.release_approval_logs FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()));

-- 4) Backup de migração
CREATE TABLE IF NOT EXISTS public.saas_migration_backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  tenant_id UUID,
  version INTEGER NOT NULL,
  migration_hash TEXT,
  table_prefix TEXT,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  restored_at TIMESTAMPTZ,
  UNIQUE (project_id, version)
);
GRANT SELECT ON public.saas_migration_backups TO authenticated;
GRANT ALL ON public.saas_migration_backups TO service_role;
ALTER TABLE public.saas_migration_backups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "migration_backups_member_read" ON public.saas_migration_backups FOR SELECT TO authenticated
  USING (tenant_id IS NOT NULL AND public.is_tenant_member(tenant_id, auth.uid()));
CREATE TRIGGER saas_migration_backups_touch BEFORE UPDATE ON public.saas_migration_backups
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();