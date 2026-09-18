DROP POLICY IF EXISTS "nbm_read_auth" ON public.nexora_brain_metrics;
CREATE POLICY "nbm_read_owner" ON public.nexora_brain_metrics FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "nbref_read_auth" ON public.nexora_brain_refactors;
CREATE POLICY "nbref_read_owner" ON public.nexora_brain_refactors FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "nbp_read_auth" ON public.nexora_brain_perceptions;
CREATE POLICY "nbp_read_owner" ON public.nexora_brain_perceptions FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));