DROP POLICY IF EXISTS "auth read generation_indicators" ON public.nexora_brain_generation_indicators;
CREATE POLICY "generation_indicators_read_owner_admin" ON public.nexora_brain_generation_indicators
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "brain_disc_read_auth" ON public.nexora_brain_discoveries;
CREATE POLICY "brain_disc_read_owner_admin" ON public.nexora_brain_discoveries
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "nbpl_read" ON public.nexora_brain_problem_library;
CREATE POLICY "nbpl_read_owner_admin" ON public.nexora_brain_problem_library
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role));