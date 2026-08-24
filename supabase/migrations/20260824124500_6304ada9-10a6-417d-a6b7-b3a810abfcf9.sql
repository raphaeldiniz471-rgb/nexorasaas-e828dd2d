CREATE TABLE IF NOT EXISTS public.project_code_builds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  spec_id uuid,
  spec_version integer,
  build_version integer NOT NULL,
  file_count integer NOT NULL DEFAULT 0,
  total_bytes integer NOT NULL DEFAULT 0,
  generator_version text NOT NULL DEFAULT 'nexora-codegen-v1',
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, build_version)
);

CREATE TABLE IF NOT EXISTS public.project_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  user_id uuid NOT NULL,
  build_id uuid NOT NULL REFERENCES public.project_code_builds(id) ON DELETE CASCADE,
  build_version integer NOT NULL,
  path text NOT NULL,
  language text NOT NULL DEFAULT 'tsx',
  content text NOT NULL,
  bytes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (build_id, path)
);

CREATE INDEX IF NOT EXISTS project_files_project_build_idx ON public.project_files (project_id, build_version);
CREATE INDEX IF NOT EXISTS project_code_builds_project_idx ON public.project_code_builds (project_id, build_version DESC);

GRANT SELECT ON public.project_code_builds TO authenticated;
GRANT ALL ON public.project_code_builds TO service_role;
GRANT SELECT ON public.project_files TO authenticated;
GRANT ALL ON public.project_files TO service_role;

ALTER TABLE public.project_code_builds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owners read their code builds" ON public.project_code_builds
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "owners read their code files" ON public.project_files
  FOR SELECT TO authenticated USING (user_id = auth.uid());