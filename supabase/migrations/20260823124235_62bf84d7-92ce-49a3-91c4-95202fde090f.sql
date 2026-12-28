REVOKE ALL ON FUNCTION public.nexora_can_access_project(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexora_can_access_project(UUID, UUID) TO authenticated, service_role;