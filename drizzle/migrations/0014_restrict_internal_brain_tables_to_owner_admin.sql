DROP POLICY IF EXISTS "nbpi_read_auth" ON public.nexora_brain_plans_internal;
CREATE POLICY "nbpi_read_owner_admin"
ON public.nexora_brain_plans_internal
FOR SELECT TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "auth read pattern_discoveries" ON public.nexora_brain_pattern_discoveries;
CREATE POLICY "pattern_discoveries_read_owner_admin"
ON public.nexora_brain_pattern_discoveries
FOR SELECT TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "brain_critique_read_auth" ON public.nexora_brain_self_critique;
CREATE POLICY "brain_critique_read_owner_admin"
ON public.nexora_brain_self_critique
FOR SELECT TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));