
-- Living Project Engine: versionamento vivo do projeto e changelog de impactos.
CREATE TABLE IF NOT EXISTS public.project_living_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  master_version INTEGER NOT NULL,
  architecture_hash TEXT,
  features_hash TEXT,
  business_hash TEXT,
  database_hash TEXT,
  frontend_hash TEXT,
  ai_hash TEXT,
  quality_hash TEXT,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_plv_project ON public.project_living_versions(project_id, created_at DESC);

GRANT SELECT ON public.project_living_versions TO authenticated;
GRANT ALL ON public.project_living_versions TO service_role;
ALTER TABLE public.project_living_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "living_versions_owner_read" ON public.project_living_versions
  FOR SELECT USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.project_living_changelog (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  from_master_version INTEGER,
  to_master_version INTEGER NOT NULL,
  changed_domains TEXT[] NOT NULL DEFAULT '{}',
  affected_modules TEXT[] NOT NULL DEFAULT '{}',
  affected_tables TEXT[] NOT NULL DEFAULT '{}',
  affected_routes TEXT[] NOT NULL DEFAULT '{}',
  affected_apis  TEXT[] NOT NULL DEFAULT '{}',
  risk TEXT NOT NULL DEFAULT 'low',
  regenerated TEXT[] NOT NULL DEFAULT '{}',
  diff JSONB NOT NULL DEFAULT '{}'::jsonb,
  impact JSONB NOT NULL DEFAULT '{}'::jsonb,
  applied BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_plc_project ON public.project_living_changelog(project_id, created_at DESC);

GRANT SELECT ON public.project_living_changelog TO authenticated;
GRANT ALL ON public.project_living_changelog TO service_role;
ALTER TABLE public.project_living_changelog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "living_changelog_owner_read" ON public.project_living_changelog
  FOR SELECT USING (auth.uid() = user_id);
