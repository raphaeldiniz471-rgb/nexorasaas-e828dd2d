DROP POLICY IF EXISTS nbms_read_auth ON public.nexora_brain_meta_strategies;
CREATE POLICY nbms_read_owner_admin
ON public.nexora_brain_meta_strategies
FOR SELECT
TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));
