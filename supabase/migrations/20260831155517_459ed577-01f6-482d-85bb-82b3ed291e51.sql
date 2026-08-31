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
  IF lowered ~ '(auth\.(users|sessions|identities|refresh_tokens|mfa)|storage\.|realtime\.|vault\.|supabase_functions\.|pg_catalog|information_schema|create\s+role|alter\s+role|drop\s+role|grant\s+all\s+on\s+database|alter\s+database|create\s+extension|pg_read_file|dblink)' THEN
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