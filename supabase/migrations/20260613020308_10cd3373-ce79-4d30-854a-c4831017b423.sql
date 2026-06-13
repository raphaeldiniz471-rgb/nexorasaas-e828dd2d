REVOKE EXECUTE ON FUNCTION public.ai_builder_create_version(uuid, uuid, text, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.ai_builder_set_active_version(uuid, uuid, uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.ai_builder_create_version(uuid, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.ai_builder_set_active_version(uuid, uuid, uuid) TO service_role;