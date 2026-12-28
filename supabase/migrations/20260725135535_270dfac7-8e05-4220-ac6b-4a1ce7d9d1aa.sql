CREATE TABLE IF NOT EXISTS public.saas_schema_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  organization_id uuid,
  version integer NOT NULL,
  migration_hash text NOT NULL,
  table_prefix text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  statements jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_tables text[] NOT NULL DEFAULT '{}',
  error text,
  rollback_available boolean NOT NULL DEFAULT false,
  executed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, version)
);

GRANT SELECT ON public.saas_schema_versions TO authenticated;
GRANT ALL ON public.saas_schema_versions TO service_role;

ALTER TABLE public.saas_schema_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant members read schema versions"
ON public.saas_schema_versions FOR SELECT TO authenticated
USING (
  organization_id IS NULL
  OR public.is_tenant_member(organization_id, auth.uid())
);

CREATE TRIGGER touch_saas_schema_versions
BEFORE UPDATE ON public.saas_schema_versions
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.saas_entity_defs
  ADD COLUMN IF NOT EXISTS entity_storage_type text NOT NULL DEFAULT 'EAV',
  ADD COLUMN IF NOT EXISTS physical_table text;

CREATE OR REPLACE FUNCTION public.nx_exec_saas_migration(
  _project_id uuid,
  _organization_id uuid,
  _version integer,
  _migration_hash text,
  _table_prefix text,
  _statements text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_stmt text;
  v_norm text;
  v_created text[] := '{}';
  v_tbl text;
  v_id uuid;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'NX_MIGRATION_FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  IF _migration_hash IS NULL OR length(_migration_hash) < 8 THEN
    RAISE EXCEPTION 'NX_MIGRATION_HASH_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  IF _table_prefix !~ '^sx_[a-z0-9_]{4,40}$' THEN
    RAISE EXCEPTION 'NX_MIGRATION_BAD_PREFIX' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.saas_schema_versions(project_id, organization_id, version, migration_hash, table_prefix, status, statements)
  VALUES (_project_id, _organization_id, _version, _migration_hash, _table_prefix, 'running', to_jsonb(_statements))
  ON CONFLICT (project_id, version) DO UPDATE
    SET migration_hash = EXCLUDED.migration_hash,
        table_prefix = EXCLUDED.table_prefix,
        statements = EXCLUDED.statements,
        status = 'running',
        error = NULL,
        updated_at = now()
  RETURNING id INTO v_id;

  FOREACH v_stmt IN ARRAY _statements LOOP
    v_norm := lower(regexp_replace(btrim(v_stmt), '\s+', ' ', 'g'));
    IF v_norm = '' THEN CONTINUE; END IF;
    IF v_norm ~ ';.*[^;[:space:]]' THEN
      RAISE EXCEPTION 'NX_MIGRATION_MULTI_STATEMENT: %', left(v_stmt, 80) USING ERRCODE = 'P0001';
    END IF;
    IF v_norm ~ '\m(drop|truncate|grant all on all|alter database|copy|do \$|pg_read|pg_write)\M' THEN
      RAISE EXCEPTION 'NX_MIGRATION_FORBIDDEN_STATEMENT: %', left(v_stmt, 80) USING ERRCODE = 'P0001';
    END IF;

    IF v_norm ~ ('^create table if not exists public\.' || _table_prefix) THEN
      v_tbl := substring(v_norm from ('^create table if not exists public\.(' || _table_prefix || '[a-z0-9_]+)'));
      v_created := array_append(v_created, v_tbl);
    ELSIF v_norm ~ ('^(alter table|create (unique )?index if not exists|create policy|create trigger|grant (select|insert|update|delete|, )+ on public\.' || _table_prefix || ')') THEN
      IF position(_table_prefix in v_norm) = 0 THEN
        RAISE EXCEPTION 'NX_MIGRATION_OUT_OF_SCOPE: %', left(v_stmt, 80) USING ERRCODE = 'P0001';
      END IF;
    ELSIF v_norm ~ '^create or replace function public\.(touch_updated_at|audit_row_change|emit_domain_event)\(' THEN
      NULL;
    ELSE
      RAISE EXCEPTION 'NX_MIGRATION_NOT_ALLOWED: %', left(v_stmt, 80) USING ERRCODE = 'P0001';
    END IF;

    EXECUTE v_stmt;
  END LOOP;

  UPDATE public.saas_schema_versions
     SET status = 'applied',
         created_tables = v_created,
         rollback_available = (array_length(v_created, 1) > 0),
         executed_at = now(),
         updated_at = now()
   WHERE id = v_id;

  RETURN jsonb_build_object('ok', true, 'version_id', v_id, 'created_tables', to_jsonb(v_created));
END;
$function$;

REVOKE ALL ON FUNCTION public.nx_exec_saas_migration(uuid, uuid, integer, text, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nx_exec_saas_migration(uuid, uuid, integer, text, text, text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.nx_rollback_saas_migration(
  _project_id uuid,
  _version integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_row public.saas_schema_versions;
  v_tbl text;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'NX_MIGRATION_FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_row FROM public.saas_schema_versions
   WHERE project_id = _project_id AND version = _version;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'NX_MIGRATION_VERSION_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  FOREACH v_tbl IN ARRAY COALESCE(v_row.created_tables, '{}') LOOP
    IF v_tbl ~ ('^' || v_row.table_prefix || '[a-z0-9_]+$') THEN
      EXECUTE format('drop table if exists public.%I cascade', v_tbl);
    END IF;
  END LOOP;

  UPDATE public.saas_schema_versions
     SET status = 'rolled_back',
         rollback_available = false,
         created_tables = '{}',
         updated_at = now()
   WHERE id = v_row.id;

  RETURN jsonb_build_object('ok', true, 'dropped', to_jsonb(COALESCE(v_row.created_tables, '{}')));
END;
$function$;

REVOKE ALL ON FUNCTION public.nx_rollback_saas_migration(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nx_rollback_saas_migration(uuid, integer) TO service_role;