DROP POLICY IF EXISTS "auth read execution_plans" ON public.nexora_brain_execution_plans;
CREATE POLICY "brain_execution_plans_owner_read"
ON public.nexora_brain_execution_plans
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "nbg_read" ON public.nexora_brain_generalizations;
CREATE POLICY "brain_generalizations_owner_read"
ON public.nexora_brain_generalizations
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "brain_meta_learning_read_auth" ON public.nexora_brain_meta_learning;
CREATE POLICY "brain_meta_learning_owner_read"
ON public.nexora_brain_meta_learning
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));