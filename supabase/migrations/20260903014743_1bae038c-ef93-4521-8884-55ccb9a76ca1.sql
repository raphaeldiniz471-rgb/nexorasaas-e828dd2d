REVOKE EXECUTE ON FUNCTION public.domain_catalog_public(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.domain_catalog_public(text) TO authenticated, service_role;