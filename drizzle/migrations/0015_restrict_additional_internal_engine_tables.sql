DROP POLICY IF EXISTS "reasoning readable" ON public.nexora_brain_reasoning_traces;
CREATE POLICY "reasoning_read_owner_admin"
ON public.nexora_brain_reasoning_traces
FOR SELECT TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "breaker readable by authenticated" ON public.nexora_engine_breaker;
CREATE POLICY "breaker_read_owner_admin"
ON public.nexora_engine_breaker
FOR SELECT TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "nbrm_read_auth" ON public.nexora_brain_reasoning_models;
CREATE POLICY "reasoning_models_read_owner_admin"
ON public.nexora_brain_reasoning_models
FOR SELECT TO authenticated
USING (public.is_owner(auth.uid()) OR public.has_role(auth.uid(), 'admin'));