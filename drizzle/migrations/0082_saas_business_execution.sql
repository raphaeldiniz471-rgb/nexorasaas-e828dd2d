CREATE TABLE public.nx_saas_business (project_id uuid PRIMARY KEY REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE, bindings jsonb NOT NULL, tables jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON public.nx_saas_business FROM anon, authenticated;
GRANT ALL ON public.nx_saas_business TO service_role;
ALTER TABLE public.nx_saas_business ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.nx_saas_attachments (id uuid PRIMARY KEY, project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE, user_id uuid NOT NULL, entity text NOT NULL, record_id uuid NOT NULL, capability text NOT NULL, name text NOT NULL, mime text NOT NULL, size integer NOT NULL CHECK (size > 0 AND size <= 5242880), path text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON public.nx_saas_attachments FROM anon, authenticated;
GRANT ALL ON public.nx_saas_attachments TO service_role;
ALTER TABLE public.nx_saas_attachments ENABLE ROW LEVEL SECURITY;
CREATE INDEX nx_saas_attachments_owner ON public.nx_saas_attachments(project_id,user_id,entity,record_id);
CREATE TABLE public.nx_saas_alerts (project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE, user_id uuid NOT NULL, entity text NOT NULL, record_id uuid NOT NULL, rule_id text NOT NULL, message text NOT NULL, active boolean NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (project_id,user_id,entity,record_id,rule_id));
REVOKE ALL ON public.nx_saas_alerts FROM anon, authenticated;
GRANT ALL ON public.nx_saas_alerts TO service_role;
ALTER TABLE public.nx_saas_alerts ENABLE ROW LEVEL SECURITY;
CREATE INDEX nx_saas_alerts_owner ON public.nx_saas_alerts(project_id,user_id,active,updated_at DESC);
CREATE OR REPLACE FUNCTION public.nx_saas_business_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE cfg public.nx_saas_business; pid uuid := TG_ARGV[0]::uuid; slug text := TG_ARGV[1]; r jsonb; value text; found boolean; a jsonb; b jsonb; matches boolean; ln numeric; rn numeric; lt timestamptz; rt timestamptz; payload jsonb; owner uuid;
BEGIN
 SELECT * INTO cfg FROM public.nx_saas_business WHERE project_id=pid;
 IF NOT FOUND THEN RAISE EXCEPTION 'BUSINESS_CONFIG_MISSING'; END IF;
 owner := CASE WHEN TG_OP='DELETE' THEN OLD.user_id ELSE NEW.user_id END;
 PERFORM pg_advisory_xact_lock(hashtextextended(pid::text || ':' || owner::text,0));
 IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN RAISE EXCEPTION 'IMMUTABLE_IDENTITY' USING ERRCODE='23514'; END IF;
 IF TG_OP='DELETE' THEN
  FOR r IN SELECT x FROM jsonb_array_elements(cfg.bindings->'relations') x WHERE x->>'to'=slug LOOP
   EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I WHERE user_id=$1 AND %I=$2)',cfg.tables->>(r->>'from'),r->>'column') INTO found USING owner,OLD.id::text;
   IF found THEN RAISE EXCEPTION 'RELATED_RECORDS_EXIST' USING ERRCODE='23503'; END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM public.nx_saas_attachments WHERE project_id=pid AND user_id=owner AND entity=slug AND record_id=OLD.id) THEN RAISE EXCEPTION 'REMOVE_ATTACHMENTS_FIRST' USING ERRCODE='23503'; END IF;
  DELETE FROM public.nx_saas_alerts WHERE project_id=pid AND user_id=owner AND entity=slug AND record_id=OLD.id;
  RETURN OLD;
 END IF;
 payload := to_jsonb(NEW);
 FOR r IN SELECT x FROM jsonb_array_elements(cfg.bindings->'relations') x WHERE x->>'from'=slug LOOP
  value := payload->>(r->>'column');
  IF value IS NOT NULL THEN
   IF value !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION 'INVALID_RELATION' USING ERRCODE='23503'; END IF;
   EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I WHERE user_id=$1 AND id=$2)',cfg.tables->>(r->>'to')) INTO found USING owner,value::uuid;
   IF NOT found THEN RAISE EXCEPTION 'INVALID_RELATION' USING ERRCODE='23503'; END IF;
  END IF;
 END LOOP;
 FOR r IN SELECT x FROM jsonb_array_elements(cfg.bindings->'rules') x WHERE x->>'entity'=slug AND x->>'when'='record_change' LOOP
  a := payload->(r->>'column'); b := CASE WHEN r->>'right_column' IS NOT NULL THEN payload->(r->>'right_column') ELSE r->'literal' END;
  matches := false;
  IF a IS NOT NULL AND a <> 'null'::jsonb AND a <> '""'::jsonb AND b IS NOT NULL AND b <> 'null'::jsonb AND b <> '""'::jsonb THEN
   IF r->>'type' IN ('number','money','calc') THEN
    ln := (a #>> '{}')::numeric; rn := (b #>> '{}')::numeric;
    matches := CASE r->>'operator' WHEN 'eq' THEN ln=rn WHEN 'neq' THEN ln<>rn WHEN 'gte' THEN ln>=rn WHEN 'gt' THEN ln>rn WHEN 'lte' THEN ln<=rn WHEN 'lt' THEN ln<rn ELSE false END;
   ELSIF r->>'type' IN ('date','datetime') THEN
    lt := (a #>> '{}')::timestamptz; rt := (b #>> '{}')::timestamptz;
    matches := CASE r->>'operator' WHEN 'eq' THEN lt=rt WHEN 'neq' THEN lt<>rt WHEN 'gte' THEN lt>=rt WHEN 'gt' THEN lt>rt WHEN 'lte' THEN lt<=rt WHEN 'lt' THEN lt<rt ELSE false END;
   ELSE matches := CASE r->>'operator' WHEN 'eq' THEN a=b WHEN 'neq' THEN a<>b ELSE false END;
   END IF;
  END IF;
  INSERT INTO public.nx_saas_alerts(project_id,user_id,entity,record_id,rule_id,message,active) VALUES(pid,owner,slug,NEW.id,r->>'id',r->>'message',matches) ON CONFLICT(project_id,user_id,entity,record_id,rule_id) DO UPDATE SET active=EXCLUDED.active,message=EXCLUDED.message,updated_at=now();
 END LOOP;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.nx_saas_business_guard() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nx_saas_business_guard() TO service_role;
CREATE OR REPLACE FUNCTION public.nx_saas_install_business(_project uuid,_bindings jsonb,_tables jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE s text; t text; r jsonb; bad boolean;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_tables)<>'object' OR jsonb_typeof(_bindings->'relations')<>'array' OR jsonb_typeof(_bindings->'rules')<>'array' THEN RAISE EXCEPTION 'INVALID_BINDINGS'; END IF;
 FOR s,t IN SELECT key,value FROM jsonb_each_text(_tables) LOOP
  IF s !~ '^[a-z0-9_]{1,40}$' OR t <> 'sx_v2' || substring(replace(_project::text,'-','') from 1 for 10) || '_' || s OR NOT EXISTS(SELECT 1 FROM public.saas_schema_versions WHERE project_id=_project AND status='applied' AND t=ANY(created_tables)) THEN RAISE EXCEPTION 'TABLE_OUT_OF_SCOPE'; END IF;
 END LOOP;
 FOR r IN SELECT x FROM jsonb_array_elements(_bindings->'relations') x LOOP
  IF NOT (_tables ? (r->>'from') AND _tables ? (r->>'to')) OR r->>'column' !~ '^[a-z][a-z0-9_]{0,62}$' THEN RAISE EXCEPTION 'INVALID_RELATION'; END IF;
  EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I c WHERE c.%I IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.%I p WHERE p.user_id=c.user_id AND p.id::text=c.%I))',_tables->>(r->>'from'),r->>'column',_tables->>(r->>'to'),r->>'column') INTO bad;
  IF bad THEN RAISE EXCEPTION 'EXISTING_RELATIONS_INVALID'; END IF;
 END LOOP;
 INSERT INTO public.nx_saas_business(project_id,bindings,tables) VALUES(_project,_bindings,_tables) ON CONFLICT(project_id) DO UPDATE SET bindings=EXCLUDED.bindings,tables=EXCLUDED.tables,updated_at=now();
 FOR s,t IN SELECT key,value FROM jsonb_each_text(_tables) LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS nx_business_guard ON public.%I',t);
  EXECUTE format('CREATE TRIGGER nx_business_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.nx_saas_business_guard(%L,%L)',t,_project::text,s);
 END LOOP;
END;
$fn$;
REVOKE ALL ON FUNCTION public.nx_saas_install_business(uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nx_saas_install_business(uuid,jsonb,jsonb) TO service_role;