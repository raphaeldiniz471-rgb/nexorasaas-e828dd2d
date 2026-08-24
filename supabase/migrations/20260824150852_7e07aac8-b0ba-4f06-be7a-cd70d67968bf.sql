REVOKE EXECUTE ON FUNCTION public.nexora_transfer_project(uuid, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.nexora_lookup_transfer_target(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.nexora_transfer_project(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.nexora_lookup_transfer_target(text) TO authenticated, service_role;