
-- 1) ads_connections: block direct read of token columns from clients
REVOKE SELECT (access_token, refresh_token) ON public.ads_connections FROM authenticated;
REVOKE SELECT (access_token, refresh_token) ON public.ads_connections FROM anon;

-- 2) published_sites: require explicit is_published flag for public reads
ALTER TABLE public.published_sites
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true;

DROP POLICY IF EXISTS "Public can read sites" ON public.published_sites;
CREATE POLICY "Public can read published sites"
  ON public.published_sites
  FOR SELECT
  USING (is_published = true);

-- 3) Revoke anon EXECUTE on SECURITY DEFINER helpers not meant for public use
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_owner(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_team_member(uuid, uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_owner(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid, uuid) TO authenticated, service_role;
