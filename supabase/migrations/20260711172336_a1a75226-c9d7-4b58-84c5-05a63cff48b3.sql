DROP POLICY IF EXISTS "admin manage roles" ON public.user_roles;

CREATE POLICY "admin manage non-owner roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  AND role <> 'owner'
  AND user_id <> auth.uid()
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
  AND role <> 'owner'
  AND user_id <> auth.uid()
);

CREATE POLICY "owner manage all roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'owner'))
WITH CHECK (public.has_role(auth.uid(), 'owner'));