DROP POLICY IF EXISTS "patterns read authenticated" ON public.nexora_brain_patterns;
CREATE POLICY "patterns read owner"
ON public.nexora_brain_patterns
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::public.app_role));

DROP POLICY IF EXISTS "nbr_read_auth" ON public.nexora_brain_reflections;
CREATE POLICY "nbr_read_owner"
ON public.nexora_brain_reflections
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::public.app_role));

DROP POLICY IF EXISTS "auth read strategy_selection" ON public.nexora_brain_strategy_selection;
CREATE POLICY "strategy_selection read owner"
ON public.nexora_brain_strategy_selection
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'::public.app_role));