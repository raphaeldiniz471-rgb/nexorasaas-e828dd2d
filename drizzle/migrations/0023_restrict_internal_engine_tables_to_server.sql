DROP POLICY IF EXISTS "nokb_read_level_access" ON public.capability_level_access;
DROP POLICY IF EXISTS "creative_memory_read_authenticated" ON public.creative_memory;
DROP POLICY IF EXISTS "independence readable" ON public.nexora_brain_independence;
REVOKE SELECT ON public.capability_level_access, public.creative_memory, public.nexora_brain_independence FROM anon, authenticated;
GRANT ALL ON public.capability_level_access, public.creative_memory, public.nexora_brain_independence TO service_role;