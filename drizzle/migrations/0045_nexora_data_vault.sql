CREATE TABLE public.nx_vault_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  project_id uuid REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE,
  path text NOT NULL,
  folder text NOT NULL DEFAULT '/',
  name text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  encrypted_fields text[] NOT NULL DEFAULT '{}',
  blind_index jsonb NOT NULL DEFAULT '{}'::jsonb,
  size_bytes integer NOT NULL DEFAULT 0,
  checksum text NOT NULL DEFAULT '',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nx_vault_path_ok CHECK (path ~ '^/[A-Za-z0-9_\-./ ]{1,500}$' AND path NOT LIKE '%..%')
);
CREATE UNIQUE INDEX nx_vault_files_unique ON public.nx_vault_files (user_id, coalesce(project_id,'00000000-0000-0000-0000-000000000000'::uuid), path);
CREATE INDEX nx_vault_files_folder ON public.nx_vault_files (user_id, project_id, folder);
CREATE INDEX nx_vault_files_blind ON public.nx_vault_files USING gin (blind_index);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_vault_files TO authenticated;
GRANT ALL ON public.nx_vault_files TO service_role;
ALTER TABLE public.nx_vault_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vault owner all" ON public.nx_vault_files FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER nx_vault_touch BEFORE UPDATE ON public.nx_vault_files
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();