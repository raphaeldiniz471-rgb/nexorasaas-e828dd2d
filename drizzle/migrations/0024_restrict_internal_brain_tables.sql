DROP POLICY IF EXISTS "auth read improvement_iterations" ON public.nexora_brain_improvement_iterations;
DROP POLICY IF EXISTS "nokb_read_steps" ON public.capability_steps;
DROP POLICY IF EXISTS "autonomy readable" ON public.nexora_brain_autonomy;
REVOKE SELECT ON public.nexora_brain_improvement_iterations FROM authenticated, anon;
REVOKE SELECT ON public.capability_steps FROM authenticated, anon;
REVOKE SELECT ON public.nexora_brain_autonomy FROM authenticated, anon;