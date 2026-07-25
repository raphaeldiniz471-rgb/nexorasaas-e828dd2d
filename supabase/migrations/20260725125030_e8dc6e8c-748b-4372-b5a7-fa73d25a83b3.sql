-- C1.3 SaaS User Identity Isolation

CREATE TABLE IF NOT EXISTS public.saas_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text,
  auth_reference text,
  status text NOT NULL DEFAULT 'active',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_users TO authenticated;
GRANT ALL ON public.saas_users TO service_role;
ALTER TABLE public.saas_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_users tenant members" ON public.saas_users
  FOR ALL TO authenticated
  USING (public.is_tenant_member(organization_id, auth.uid()))
  WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));

CREATE UNIQUE INDEX IF NOT EXISTS saas_users_org_email_uidx ON public.saas_users (organization_id, lower(email));
CREATE INDEX IF NOT EXISTS saas_users_org_idx ON public.saas_users (organization_id);
CREATE INDEX IF NOT EXISTS saas_users_email_idx ON public.saas_users (lower(email));
CREATE INDEX IF NOT EXISTS saas_users_status_idx ON public.saas_users (status);

CREATE TABLE IF NOT EXISTS public.saas_user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.saas_users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  token_reference text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_user_sessions TO authenticated;
GRANT ALL ON public.saas_user_sessions TO service_role;
ALTER TABLE public.saas_user_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_user_sessions tenant members" ON public.saas_user_sessions
  FOR ALL TO authenticated
  USING (public.is_tenant_member(organization_id, auth.uid()))
  WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));

CREATE UNIQUE INDEX IF NOT EXISTS saas_user_sessions_token_uidx ON public.saas_user_sessions (token_reference);
CREATE INDEX IF NOT EXISTS saas_user_sessions_org_idx ON public.saas_user_sessions (organization_id);
CREATE INDEX IF NOT EXISTS saas_user_sessions_user_idx ON public.saas_user_sessions (user_id);

CREATE TABLE IF NOT EXISTS public.saas_user_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'viewer',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  token text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saas_user_invites TO authenticated;
GRANT ALL ON public.saas_user_invites TO service_role;
ALTER TABLE public.saas_user_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "saas_user_invites tenant members" ON public.saas_user_invites
  FOR ALL TO authenticated
  USING (public.is_tenant_member(organization_id, auth.uid()))
  WITH CHECK (public.is_tenant_member(organization_id, auth.uid()));

CREATE UNIQUE INDEX IF NOT EXISTS saas_user_invites_token_uidx ON public.saas_user_invites (token);
CREATE INDEX IF NOT EXISTS saas_user_invites_org_idx ON public.saas_user_invites (organization_id);
CREATE INDEX IF NOT EXISTS saas_user_invites_status_idx ON public.saas_user_invites (status);

-- organization_members: vínculo real com a identidade SaaS
ALTER TABLE public.organization_members
  ADD COLUMN IF NOT EXISTS saas_user_id uuid REFERENCES public.saas_users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS organization_members_saas_user_idx ON public.organization_members (saas_user_id);

CREATE TRIGGER trg_saas_users_updated_at BEFORE UPDATE ON public.saas_users
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_saas_user_invites_updated_at BEFORE UPDATE ON public.saas_user_invites
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Autoridade de pertencimento por identidade SaaS
CREATE OR REPLACE FUNCTION public.is_saas_user_member(_saas_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.saas_users u
    WHERE u.id = _saas_user_id
      AND u.organization_id = _org_id
      AND u.status = 'active'
  );
$$;