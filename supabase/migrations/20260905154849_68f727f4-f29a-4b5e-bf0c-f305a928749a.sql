ALTER TABLE public.published_sites
  ADD COLUMN IF NOT EXISTS publication_status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_published_at timestamptz,
  ADD COLUMN IF NOT EXISTS publish_error text,
  ADD COLUMN IF NOT EXISTS thumbnail_url text,
  ADD COLUMN IF NOT EXISTS primary_domain text,
  ADD COLUMN IF NOT EXISTS published_version_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'published_sites_publication_status_check') THEN
    ALTER TABLE public.published_sites
      ADD CONSTRAINT published_sites_publication_status_check
      CHECK (publication_status IN ('draft','publishing','published','unpublished','failed'));
  END IF;
END $$;

UPDATE public.published_sites
SET published_at = COALESCE(published_at, created_at),
    last_published_at = COALESCE(last_published_at, updated_at, created_at)
WHERE published_at IS NULL OR last_published_at IS NULL;

CREATE TABLE IF NOT EXISTS public.published_site_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES public.published_sites(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version_number integer NOT NULL DEFAULT 1,
  spec jsonb NOT NULL,
  thumbnail_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.published_site_versions TO authenticated;
GRANT ALL ON public.published_site_versions TO service_role;

ALTER TABLE public.published_site_versions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='published_site_versions' AND policyname='Owners manage their published versions') THEN
    CREATE POLICY "Owners manage their published versions"
      ON public.published_site_versions
      FOR ALL TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS published_site_versions_site_version_idx
  ON public.published_site_versions(site_id, version_number);
CREATE INDEX IF NOT EXISTS published_site_versions_project_idx
  ON public.published_site_versions(project_id);

DELETE FROM public.published_sites a
USING public.published_sites b
WHERE a.project_id IS NOT NULL
  AND a.project_id = b.project_id
  AND a.created_at < b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS published_sites_project_unique_idx
  ON public.published_sites(project_id) WHERE project_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS published_sites_primary_domain_idx
  ON public.published_sites(primary_domain) WHERE primary_domain IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'published_site_versions_touch') THEN
    CREATE TRIGGER published_site_versions_touch
      BEFORE UPDATE ON public.published_site_versions
      FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
  END IF;
END $$;