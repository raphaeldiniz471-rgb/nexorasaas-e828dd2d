CREATE TABLE IF NOT EXISTS public.application_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id text NOT NULL,
  project_id text NOT NULL,
  user_id uuid,
  trace_id text NOT NULL,
  attempt integer NOT NULL DEFAULT 1,
  stage text NOT NULL,
  status text NOT NULL,
  command text,
  exit_code integer,
  stdout text,
  stderr text,
  diagnostics jsonb NOT NULL DEFAULT '[]'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.application_executions TO authenticated;
GRANT ALL ON public.application_executions TO service_role;
ALTER TABLE public.application_executions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own executions readable" ON public.application_executions
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS application_executions_trace_idx ON public.application_executions (trace_id);
CREATE INDEX IF NOT EXISTS application_executions_app_idx ON public.application_executions (application_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.application_migrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id text NOT NULL,
  project_id text,
  user_id uuid,
  trace_id text,
  migration_name text NOT NULL,
  checksum text NOT NULL,
  sql_text text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  applied_at timestamptz,
  execution_time integer,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, checksum)
);

GRANT SELECT ON public.application_migrations TO authenticated;
GRANT ALL ON public.application_migrations TO service_role;
ALTER TABLE public.application_migrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own migrations readable" ON public.application_migrations
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS application_migrations_app_idx ON public.application_migrations (application_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.nexora_apply_application_migration(_schema text, _sql text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  started timestamptz := clock_timestamp();
  lowered text := lower(_sql);
BEGIN
  IF _schema !~ '^app_[a-z0-9_]{3,60}$' THEN
    RAISE EXCEPTION 'INVALID_SCHEMA: %', _schema;
  END IF;
  IF lowered ~ '(auth\.|storage\.|realtime\.|vault\.|supabase_functions\.|pg_catalog|information_schema|create\s+role|alter\s+role|drop\s+role|grant\s+all\s+on\s+database|alter\s+database|create\s+extension|copy\s|pg_read_file|dblink)' THEN
    RAISE EXCEPTION 'FORBIDDEN_STATEMENT';
  END IF;
  IF lowered ~ '\bpublic\.' THEN
    RAISE EXCEPTION 'FORBIDDEN_PUBLIC_SCHEMA_ACCESS';
  END IF;

  EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I', _schema);
  EXECUTE format('SET LOCAL search_path = %I', _schema);
  EXECUTE _sql;

  RETURN jsonb_build_object(
    'ok', true,
    'schema', _schema,
    'execution_time_ms', (extract(epoch from (clock_timestamp() - started)) * 1000)::int
  );
END;
$$;

REVOKE ALL ON FUNCTION public.nexora_apply_application_migration(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_apply_application_migration(text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.nexora_describe_application_schema(_schema text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_object_agg(t.table_name, t.cols), '{}'::jsonb)
  FROM (
    SELECT c.table_name, jsonb_agg(c.column_name ORDER BY c.ordinal_position) AS cols
    FROM information_schema.columns c
    WHERE c.table_schema = _schema
    GROUP BY c.table_name
  ) t;
$$;

REVOKE ALL ON FUNCTION public.nexora_describe_application_schema(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_describe_application_schema(text) TO service_role;