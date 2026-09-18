DROP POLICY IF EXISTS "nbrl_read" ON public.nexora_brain_reasoning_library;
CREATE POLICY "nbrl_read_owner" ON public.nexora_brain_reasoning_library
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'));

DROP POLICY IF EXISTS "brain_freedom_audit_read_auth" ON public.nexora_brain_freedom_audit;
CREATE POLICY "brain_freedom_audit_read_owner" ON public.nexora_brain_freedom_audit
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'));

DROP POLICY IF EXISTS "teams read auth" ON public.nexora_brain_teams;
CREATE POLICY "brain_teams_read_owner" ON public.nexora_brain_teams
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'));