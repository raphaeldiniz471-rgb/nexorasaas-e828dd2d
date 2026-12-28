DROP POLICY IF EXISTS "auth read reasoning_chains" ON public.nexora_brain_reasoning_chains;
CREATE POLICY "reasoning_chains_read_owner_admin"
ON public.nexora_brain_reasoning_chains
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "auth read task_understanding" ON public.nexora_brain_task_understanding;
CREATE POLICY "task_understanding_read_owner_admin"
ON public.nexora_brain_task_understanding
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "auth read domain_candidates" ON public.nexora_brain_domain_candidates;
CREATE POLICY "domain_candidates_read_owner_admin"
ON public.nexora_brain_domain_candidates
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::public.app_role)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);