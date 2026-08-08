-- Revoke public execution of nexora_resource_reset for extra safety
REVOKE EXECUTE ON FUNCTION public.nexora_resource_reset(uuid, text, integer) FROM public;
REVOKE EXECUTE ON FUNCTION public.nexora_resource_reset(uuid, text, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.nexora_resource_reset(uuid, text, integer) FROM authenticated;

-- Allow service_role (used by server functions) to execute it
GRANT EXECUTE ON FUNCTION public.nexora_resource_reset(uuid, text, integer) TO service_role;
