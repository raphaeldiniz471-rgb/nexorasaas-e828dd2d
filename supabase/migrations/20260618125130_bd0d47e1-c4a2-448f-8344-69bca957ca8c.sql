
-- 1) Restrict public read of published_sites: don't expose user_id column
REVOKE SELECT ON public.published_sites FROM anon;
GRANT SELECT (id, slug, spec, project_id, created_at, updated_at) ON public.published_sites TO anon;

-- 2) Harden has_role: make SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- 3) Storage policies for ai-site-images (per-user folder)
CREATE POLICY "ai-site-images select own"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'ai-site-images' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "ai-site-images insert own"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'ai-site-images' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "ai-site-images update own"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'ai-site-images' AND (auth.uid())::text = (storage.foldername(name))[1])
WITH CHECK (bucket_id = 'ai-site-images' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "ai-site-images delete own"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'ai-site-images' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- 4) Add UPDATE policy on nx-chat scoped to file owner
CREATE POLICY "chat update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'nx-chat' AND ((auth.uid())::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin'::app_role)))
WITH CHECK (bucket_id = 'nx-chat' AND ((auth.uid())::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin'::app_role)));
