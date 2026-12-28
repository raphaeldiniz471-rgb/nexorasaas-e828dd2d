CREATE OR REPLACE FUNCTION public.published_site_image_exists(_path text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.published_sites
    WHERE spec::text LIKE '%' || _path || '%'
  );
$$;
REVOKE ALL ON FUNCTION public.published_site_image_exists(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.published_site_image_exists(text) TO service_role;