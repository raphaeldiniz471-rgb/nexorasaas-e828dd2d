REVOKE EXECUTE ON FUNCTION public.nexora_next_code_build_version(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.nexora_next_code_build_version(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.nexora_next_code_build_version(uuid) TO authenticated, service_role;