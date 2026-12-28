CREATE TABLE public.nx_vault_file_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id uuid NOT NULL REFERENCES public.nx_vault_files(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  version integer NOT NULL,
  data jsonb NOT NULL,
  encrypted_fields text[] NOT NULL DEFAULT '{}',
  size_bytes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nx_vault_file_versions TO authenticated;
GRANT ALL ON public.nx_vault_file_versions TO service_role;
ALTER TABLE public.nx_vault_file_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads versions" ON public.nx_vault_file_versions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX nx_vault_file_versions_file_idx ON public.nx_vault_file_versions(file_id, version DESC);

CREATE OR REPLACE FUNCTION public.nx_vault_snapshot_version() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.data IS DISTINCT FROM NEW.data THEN
    INSERT INTO public.nx_vault_file_versions(file_id,user_id,version,data,encrypted_fields,size_bytes)
    VALUES (OLD.id, OLD.user_id, OLD.version, OLD.data, OLD.encrypted_fields, OLD.size_bytes);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER nx_vault_files_snapshot BEFORE UPDATE ON public.nx_vault_files
FOR EACH ROW EXECUTE FUNCTION public.nx_vault_snapshot_version();

CREATE TABLE public.nx_vault_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  project_id uuid,
  name text NOT NULL CHECK (name ~ '^[a-z0-9_]{1,60}$'),
  columns jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX nx_vault_tables_uniq ON public.nx_vault_tables(user_id, coalesce(project_id,'00000000-0000-0000-0000-000000000000'::uuid), name);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_vault_tables TO authenticated;
GRANT ALL ON public.nx_vault_tables TO service_role;
ALTER TABLE public.nx_vault_tables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner manages tables" ON public.nx_vault_tables FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.nx_vault_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id uuid NOT NULL REFERENCES public.nx_vault_tables(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',
  encrypted_fields text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nx_vault_rows_table_idx ON public.nx_vault_rows(table_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nx_vault_rows TO authenticated;
GRANT ALL ON public.nx_vault_rows TO service_role;
ALTER TABLE public.nx_vault_rows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner manages rows" ON public.nx_vault_rows FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());