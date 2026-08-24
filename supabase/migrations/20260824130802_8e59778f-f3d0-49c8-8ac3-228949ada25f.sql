ALTER TABLE public.project_code_builds
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'success',
  ADD COLUMN IF NOT EXISTS failure_code text,
  ADD COLUMN IF NOT EXISTS failure_detail text;

CREATE OR REPLACE FUNCTION public.nexora_next_code_build_version(_project_id uuid)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _next integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('nexora_code_build:' || _project_id::text));
  SELECT COALESCE(MAX(build_version), 0) + 1 INTO _next
  FROM public.project_code_builds
  WHERE project_id = _project_id;
  RETURN _next;
END;
$$;

GRANT EXECUTE ON FUNCTION public.nexora_next_code_build_version(uuid) TO authenticated, service_role;

GRANT SELECT, INSERT, DELETE ON public.project_code_builds TO authenticated;
GRANT ALL ON public.project_code_builds TO service_role;
GRANT SELECT, INSERT, DELETE ON public.project_files TO authenticated;
GRANT ALL ON public.project_files TO service_role;

DROP POLICY IF EXISTS "code_builds_insert_own" ON public.project_code_builds;
CREATE POLICY "code_builds_insert_own" ON public.project_code_builds
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "code_builds_delete_own" ON public.project_code_builds;
CREATE POLICY "code_builds_delete_own" ON public.project_code_builds
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "project_files_insert_own" ON public.project_files;
CREATE POLICY "project_files_insert_own" ON public.project_files
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "project_files_delete_own" ON public.project_files;
CREATE POLICY "project_files_delete_own" ON public.project_files
  FOR DELETE TO authenticated USING (auth.uid() = user_id);