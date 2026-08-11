CREATE OR REPLACE FUNCTION public.orbita_is_member(_organization_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orbita_members
    WHERE organization_id = _organization_id AND user_id = _user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.orbita_is_admin(_organization_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orbita_members
    WHERE organization_id = _organization_id
      AND user_id = _user_id
      AND role IN ('owner'::public.orbita_role, 'admin'::public.orbita_role)
  )
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin(_tenant_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.saas_users
    WHERE COALESCE(tenant_id, organization_id) = _tenant_id
      AND auth_user_id = _user_id
      AND role IN ('owner', 'admin')
      AND status IS DISTINCT FROM 'inactive'
  )
$$;

REVOKE ALL ON FUNCTION public.orbita_is_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.orbita_is_admin(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_tenant_admin(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.orbita_is_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.orbita_is_admin(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_tenant_admin(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Tenant isolation for members" ON public.orbita_members;
CREATE POLICY "orbita_members_tenant_read"
ON public.orbita_members FOR SELECT TO authenticated
USING (public.orbita_is_member(organization_id, auth.uid()));
CREATE POLICY "orbita_members_admin_insert"
ON public.orbita_members FOR INSERT TO authenticated
WITH CHECK (public.orbita_is_admin(organization_id, auth.uid()));
CREATE POLICY "orbita_members_admin_update"
ON public.orbita_members FOR UPDATE TO authenticated
USING (public.orbita_is_admin(organization_id, auth.uid()))
WITH CHECK (public.orbita_is_admin(organization_id, auth.uid()));
CREATE POLICY "orbita_members_admin_delete"
ON public.orbita_members FOR DELETE TO authenticated
USING (public.orbita_is_admin(organization_id, auth.uid()));

DROP POLICY IF EXISTS "saas_roles_tenant_write" ON public.saas_roles;
CREATE POLICY "saas_roles_admin_insert"
ON public.saas_roles FOR INSERT TO authenticated
WITH CHECK (public.is_tenant_admin(tenant_id, auth.uid()));
CREATE POLICY "saas_roles_admin_update"
ON public.saas_roles FOR UPDATE TO authenticated
USING (public.is_tenant_admin(tenant_id, auth.uid()))
WITH CHECK (public.is_tenant_admin(tenant_id, auth.uid()));
CREATE POLICY "saas_roles_admin_delete"
ON public.saas_roles FOR DELETE TO authenticated
USING (public.is_tenant_admin(tenant_id, auth.uid()));

DROP POLICY IF EXISTS "saas_users tenant members" ON public.saas_users;
CREATE POLICY "saas_users_tenant_read"
ON public.saas_users FOR SELECT TO authenticated
USING (public.is_tenant_member(COALESCE(tenant_id, organization_id), auth.uid()));
CREATE POLICY "saas_users_admin_insert"
ON public.saas_users FOR INSERT TO authenticated
WITH CHECK (public.is_tenant_admin(COALESCE(tenant_id, organization_id), auth.uid()));
CREATE POLICY "saas_users_admin_update"
ON public.saas_users FOR UPDATE TO authenticated
USING (public.is_tenant_admin(COALESCE(tenant_id, organization_id), auth.uid()))
WITH CHECK (public.is_tenant_admin(COALESCE(tenant_id, organization_id), auth.uid()));
CREATE POLICY "saas_users_admin_delete"
ON public.saas_users FOR DELETE TO authenticated
USING (public.is_tenant_admin(COALESCE(tenant_id, organization_id), auth.uid()));