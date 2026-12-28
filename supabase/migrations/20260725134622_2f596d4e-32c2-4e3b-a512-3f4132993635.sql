-- C3 — SaaS End User Identity & Access
ALTER TABLE public.saas_users
  ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS auth_user_id uuid,
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'employee',
  ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.saas_users SET tenant_id = organization_id WHERE tenant_id IS NULL;
ALTER TABLE public.saas_users ALTER COLUMN tenant_id SET NOT NULL;

UPDATE public.saas_users u
   SET role = m.role,
       permissions = CASE WHEN jsonb_typeof(m.permissions) = 'object' THEN m.permissions ELSE u.permissions END
  FROM public.organization_members m
 WHERE m.saas_user_id = u.id AND u.role = 'employee';

UPDATE public.saas_users
   SET auth_user_id = auth_reference::uuid
 WHERE auth_user_id IS NULL
   AND auth_reference ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

CREATE INDEX IF NOT EXISTS saas_users_tenant_idx ON public.saas_users(tenant_id);
CREATE INDEX IF NOT EXISTS saas_users_auth_user_idx ON public.saas_users(auth_user_id);
CREATE UNIQUE INDEX IF NOT EXISTS saas_users_org_email_uidx ON public.saas_users(organization_id, lower(email));

-- ── saas_roles ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.saas_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  label text,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_roles TO authenticated;
GRANT ALL ON public.saas_roles TO service_role;
ALTER TABLE public.saas_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_roles_tenant_read" ON public.saas_roles FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()));
CREATE POLICY "saas_roles_tenant_write" ON public.saas_roles FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()))
  WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()));
CREATE UNIQUE INDEX IF NOT EXISTS saas_roles_org_name_uidx ON public.saas_roles(organization_id, name);
CREATE INDEX IF NOT EXISTS saas_roles_tenant_idx ON public.saas_roles(tenant_id);
CREATE TRIGGER saas_roles_touch BEFORE UPDATE ON public.saas_roles
  FOR EACH ROW EXECUTE FUNCTION public.touch_saas_updated_at();

-- ── saas_invitations ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.saas_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text,
  role text NOT NULL DEFAULT 'employee',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  token text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  invited_by uuid,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_invitations TO authenticated;
GRANT ALL ON public.saas_invitations TO service_role;
ALTER TABLE public.saas_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_invitations_tenant_all" ON public.saas_invitations FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid()))
  WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()));
CREATE INDEX IF NOT EXISTS saas_invitations_tenant_idx ON public.saas_invitations(tenant_id);
CREATE INDEX IF NOT EXISTS saas_invitations_email_idx ON public.saas_invitations(organization_id, lower(email));
CREATE INDEX IF NOT EXISTS saas_invitations_status_idx ON public.saas_invitations(status, expires_at);
CREATE TRIGGER saas_invitations_touch BEFORE UPDATE ON public.saas_invitations
  FOR EACH ROW EXECUTE FUNCTION public.touch_saas_updated_at();

-- ── Roles padrão por organização ───────────────────────────
CREATE OR REPLACE FUNCTION public.saas_seed_default_roles(_org_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.saas_roles (organization_id, tenant_id, name, label, permissions, is_system)
  VALUES
    (_org_id, _org_id, 'owner', 'Proprietário', '{"create":true,"read":true,"update":true,"delete":true,"approve":true,"manage_users":true,"financial_access":true}'::jsonb, true),
    (_org_id, _org_id, 'admin', 'Administrador', '{"create":true,"read":true,"update":true,"delete":true,"approve":true,"manage_users":true,"financial_access":true}'::jsonb, true),
    (_org_id, _org_id, 'manager', 'Gerente', '{"create":true,"read":true,"update":true,"delete":false,"approve":true,"manage_users":false,"financial_access":true}'::jsonb, true),
    (_org_id, _org_id, 'employee', 'Funcionário', '{"create":true,"read":true,"update":true,"delete":false,"approve":false,"manage_users":false,"financial_access":false}'::jsonb, true),
    (_org_id, _org_id, 'viewer', 'Visualizador', '{"create":false,"read":true,"update":false,"delete":false,"approve":false,"manage_users":false,"financial_access":false}'::jsonb, true)
  ON CONFLICT (organization_id, name) DO NOTHING;
$$;

INSERT INTO public.saas_roles (organization_id, tenant_id, name, label, permissions, is_system)
SELECT o.id, o.id, r.name, r.label, r.perms, true
FROM public.organizations o
CROSS JOIN (VALUES
  ('owner','Proprietário','{"create":true,"read":true,"update":true,"delete":true,"approve":true,"manage_users":true,"financial_access":true}'::jsonb),
  ('admin','Administrador','{"create":true,"read":true,"update":true,"delete":true,"approve":true,"manage_users":true,"financial_access":true}'::jsonb),
  ('manager','Gerente','{"create":true,"read":true,"update":true,"delete":false,"approve":true,"manage_users":false,"financial_access":true}'::jsonb),
  ('employee','Funcionário','{"create":true,"read":true,"update":true,"delete":false,"approve":false,"manage_users":false,"financial_access":false}'::jsonb),
  ('viewer','Visualizador','{"create":false,"read":true,"update":false,"delete":false,"approve":false,"manage_users":false,"financial_access":false}'::jsonb)
) AS r(name,label,perms)
ON CONFLICT (organization_id, name) DO NOTHING;