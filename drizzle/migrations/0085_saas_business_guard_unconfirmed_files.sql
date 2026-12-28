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
  IF EXISTS(SELECT 1 FROM public.nx_saas_attachments WHERE project_id=pid AND user_id=owner AND entity=slug AND record_id=OLD.id AND ready) THEN RAISE EXCEPTION 'REMOVE_ATTACHMENTS_FIRST' USING ERRCODE='23503'; END IF;
  DELETE FROM public.nx_saas_attachments WHERE project_id=pid AND user_id=owner AND entity=slug AND record_id=OLD.id AND NOT ready;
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