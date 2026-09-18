DROP POLICY IF EXISTS "brain_sp_read_auth" ON public.nexora_brain_specialist_proposals;
CREATE POLICY "brain_sp_read_owner"
ON public.nexora_brain_specialist_proposals
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::public.app_role));

DROP POLICY IF EXISTS "brain_goals_read_auth" ON public.nexora_brain_goals;
CREATE POLICY "brain_goals_read_owner"
ON public.nexora_brain_goals
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::public.app_role));

DROP POLICY IF EXISTS "brain_evo_read_auth" ON public.nexora_brain_evolution;
CREATE POLICY "brain_evo_read_owner"
ON public.nexora_brain_evolution
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::public.app_role));