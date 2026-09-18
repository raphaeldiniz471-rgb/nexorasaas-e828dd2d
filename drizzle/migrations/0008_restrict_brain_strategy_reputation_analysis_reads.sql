DROP POLICY IF EXISTS "nbs_read_auth" ON public.nexora_brain_strategies;
CREATE POLICY "nbs_read_owner_admin"
ON public.nexora_brain_strategies
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "brain_reputation_read_auth" ON public.nexora_brain_reputation;
CREATE POLICY "brain_reputation_read_owner_admin"
ON public.nexora_brain_reputation
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "nbsa_read_auth" ON public.nexora_brain_self_analysis;
CREATE POLICY "nbsa_read_owner_admin"
ON public.nexora_brain_self_analysis
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);