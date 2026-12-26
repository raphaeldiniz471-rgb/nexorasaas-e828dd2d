DO $do$
DECLARE olddef text; newdef text;
BEGIN
 SELECT pg_get_functiondef('public.nx_saas_business_guard()'::regprocedure) INTO olddef;
 newdef := replace(olddef, 'AND coalesce(CASE WHEN TG_OP=''DELETE'' THEN (r->>''remove'')::boolean ELSE (r->>''edit'')::boolean END,false);', 'AND coalesce(CASE WHEN TG_OP=''DELETE'' THEN (r->>''remove'')::boolean ELSE (r->>''edit'')::boolean AND payload IS DISTINCT FROM prior END,false);');
 IF newdef=olddef THEN RAISE EXCEPTION 'Guard source did not match expected version'; END IF;
 EXECUTE newdef;
END;
$do$;