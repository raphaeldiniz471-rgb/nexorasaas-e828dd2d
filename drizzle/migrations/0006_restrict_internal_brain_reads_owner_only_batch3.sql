DROP POLICY IF EXISTS "auth read topology_signals" ON public.nexora_brain_topology_signals;
CREATE POLICY "brain_topology_read_owner" ON public.nexora_brain_topology_signals
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "brain_hmem_read_auth" ON public.nexora_brain_hierarchical_memory;
CREATE POLICY "brain_hmem_read_owner" ON public.nexora_brain_hierarchical_memory
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "brain_plans_read_auth" ON public.nexora_brain_plans;
CREATE POLICY "brain_plans_read_owner" ON public.nexora_brain_plans
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));