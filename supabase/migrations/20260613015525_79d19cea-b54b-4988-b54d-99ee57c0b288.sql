WITH numbered AS (
  SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY created_at, id) AS new_number
  FROM public.ai_builder_versions
)
UPDATE public.ai_builder_versions v
SET version_number = numbered.new_number
FROM numbered
WHERE v.id = numbered.id AND v.version_number IS DISTINCT FROM numbered.new_number;

WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY updated_at DESC, created_at DESC, id DESC) AS rn
  FROM public.published_sites
  WHERE project_id IS NOT NULL
)
DELETE FROM public.published_sites p
USING ranked
WHERE p.id = ranked.id AND ranked.rn > 1;

ALTER TABLE public.ai_builder_versions
  ADD CONSTRAINT ai_builder_versions_project_version_unique UNIQUE (project_id, version_number),
  ADD CONSTRAINT ai_builder_versions_id_project_unique UNIQUE (id, project_id);

ALTER TABLE public.ai_builder_projects
  ADD CONSTRAINT ai_builder_projects_current_version_fkey
  FOREIGN KEY (current_version_id, id)
  REFERENCES public.ai_builder_versions(id, project_id)
  DEFERRABLE INITIALLY DEFERRED;

CREATE UNIQUE INDEX published_sites_one_per_project
  ON public.published_sites(project_id)
  WHERE project_id IS NOT NULL;

CREATE TABLE public.site_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES public.published_sites(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email text CHECK (email IS NULL OR char_length(email) <= 255),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 40),
  message text CHECK (message IS NULL OR char_length(message) <= 2000),
  source text NOT NULL DEFAULT 'website' CHECK (char_length(source) <= 50),
  page_url text CHECK (page_url IS NULL OR char_length(page_url) <= 500),
  ip_hash text,
  user_agent text CHECK (user_agent IS NULL OR char_length(user_agent) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.site_leads TO authenticated;
GRANT ALL ON public.site_leads TO service_role;
ALTER TABLE public.site_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Site owners can read leads" ON public.site_leads FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "Site owners can update leads" ON public.site_leads FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Site owners can delete leads" ON public.site_leads FOR DELETE TO authenticated USING (auth.uid() = owner_id);
CREATE INDEX site_leads_owner_created_idx ON public.site_leads(owner_id, created_at DESC);
CREATE INDEX site_leads_site_created_idx ON public.site_leads(site_id, created_at DESC);
CREATE TRIGGER site_leads_touch_updated_at BEFORE UPDATE ON public.site_leads FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.ai_builder_create_version(_user_id uuid, _project_id uuid, _html text, _prompt text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_version_id uuid; v_next_number integer;
BEGIN
  IF auth.uid() IS DISTINCT FROM _user_id AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM public.ai_builder_projects WHERE id = _project_id AND user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PROJECT_NOT_FOUND' USING ERRCODE = 'P0002'; END IF;
  SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_number FROM public.ai_builder_versions WHERE project_id = _project_id;
  INSERT INTO public.ai_builder_versions(project_id, user_id, version_number, html, prompt)
  VALUES (_project_id, _user_id, v_next_number, _html, _prompt) RETURNING id INTO v_version_id;
  UPDATE public.ai_builder_projects SET current_version_id = v_version_id, updated_at = now() WHERE id = _project_id AND user_id = _user_id;
  RETURN v_version_id;
END; $$;
REVOKE ALL ON FUNCTION public.ai_builder_create_version(uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ai_builder_create_version(uuid, uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.ai_builder_set_active_version(_user_id uuid, _project_id uuid, _version_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS DISTINCT FROM _user_id AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
  UPDATE public.ai_builder_projects p SET current_version_id = _version_id, updated_at = now()
  WHERE p.id = _project_id AND p.user_id = _user_id
    AND EXISTS (SELECT 1 FROM public.ai_builder_versions v WHERE v.id = _version_id AND v.project_id = _project_id AND v.user_id = _user_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'VERSION_NOT_FOUND' USING ERRCODE = 'P0002'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.ai_builder_set_active_version(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ai_builder_set_active_version(uuid, uuid, uuid) TO authenticated, service_role;