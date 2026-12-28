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
  v_relax boolean;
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
    -- Evolução pelo chat: só relaxa regras das tabelas do próprio app (etapas e obrigatoriedade); nenhum dado é removido.
    v_relax := v_norm ~ ('^alter table public\.' || _table_prefix || '_[a-z0-9_]+ (drop constraint if exists ' || _table_prefix || '_[a-z0-9_]*_check[0-9]*|alter column [a-z][a-z0-9_]{0,62} drop not null);?$')
      AND v_norm !~ ' alter column (id|user_id|created_at) ';
    IF NOT v_relax AND v_norm ~ '\m(drop|truncate|grant all on all|alter database|copy|do \$|pg_read|pg_write)\M' THEN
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