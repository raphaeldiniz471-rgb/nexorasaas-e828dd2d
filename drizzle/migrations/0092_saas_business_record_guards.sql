CREATE OR REPLACE FUNCTION public.nx_saas_business_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE cfg public.nx_saas_business; pid uuid := TG_ARGV[0]::uuid; slug text := TG_ARGV[1]; r jsonb; value text; found boolean; a jsonb; b jsonb; matches boolean; ln numeric; rn numeric; lt timestamptz; rt timestamptz; payload jsonb; owner uuid; nv text; ia bigint; ib bigint; prior jsonb;
BEGIN
 SELECT * INTO cfg FROM public.nx_saas_business WHERE project_id=pid;
 IF NOT FOUND THEN RAISE EXCEPTION 'BUSINESS_CONFIG_MISSING'; END IF;
 owner := CASE WHEN TG_OP='DELETE' THEN OLD.user_id ELSE NEW.user_id END;
 PERFORM pg_advisory_xact_lock(hashtextextended(pid::text || ':' || owner::text,0));
 IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN RAISE EXCEPTION 'IMMUTABLE_IDENTITY' USING ERRCODE='23514'; END IF;
 -- Record rules written by the owner. A change made by an automation (nested trigger) is never refused by them.
 IF pg_trigger_depth() = 1 THEN
  prior := CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END;
  payload := CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END;
  FOR r IN SELECT x FROM jsonb_array_elements(coalesce(cfg.bindings->'guards','[]'::jsonb)) x WHERE x->>'entity'=slug LOOP
   matches := false;
   IF r->>'kind'='lock' THEN
    IF prior IS NOT NULL THEN
     matches := (prior->>(r->>'column')) IS NOT DISTINCT FROM (r->>'value') AND coalesce(CASE WHEN TG_OP='DELETE' THEN (r->>'remove')::boolean ELSE (r->>'edit')::boolean END,false);
    END IF;
   ELSIF r->>'kind'='forward' THEN
    IF TG_OP='UPDATE' THEN
     value := prior->>(r->>'column'); nv := payload->>(r->>'column');
     SELECT min(o.ord) INTO ia FROM jsonb_array_elements_text(r->'options') WITH ORDINALITY o(v,ord) WHERE o.v=value;
     SELECT min(o.ord) INTO ib FROM jsonb_array_elements_text(r->'options') WITH ORDINALITY o(v,ord) WHERE o.v=nv;
     matches := ia IS NOT NULL AND ib IS NOT NULL AND ib < ia AND (r->>'from' IS NULL OR value = r->>'from') AND (r->>'to' IS NULL OR nv = r->>'to');
    END IF;
   ELSIF r->>'kind'='check' AND payload IS NOT NULL THEN
    a := payload->(r->>'column'); b := CASE WHEN r->>'right_column' IS NOT NULL THEN payload->(r->>'right_column') ELSE r->'literal' END;
    IF a IS NOT NULL AND a <> 'null'::jsonb AND a <> '""'::jsonb AND b IS NOT NULL AND b <> 'null'::jsonb AND b <> '""'::jsonb THEN
     IF coalesce((r->>'date')::boolean,false) THEN
      lt := (a #>> '{}')::timestamptz; rt := (b #>> '{}')::timestamptz;
      matches := NOT CASE r->>'operator' WHEN 'gte' THEN lt>=rt WHEN 'gt' THEN lt>rt WHEN 'lte' THEN lt<=rt WHEN 'lt' THEN lt<rt ELSE true END;
     ELSE
      ln := (a #>> '{}')::numeric; rn := (b #>> '{}')::numeric;
      matches := NOT CASE r->>'operator' WHEN 'gte' THEN ln>=rn WHEN 'gt' THEN ln>rn WHEN 'lte' THEN ln<=rn WHEN 'lt' THEN ln<rn ELSE true END;
     END IF;
    END IF;
   END IF;
   IF matches THEN RAISE EXCEPTION 'NX_RULE %', r->>'message' USING ERRCODE='23514'; END IF;
  END LOOP;
 END IF;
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
$function$;

CREATE OR REPLACE FUNCTION public.nx_saas_install_business(_project uuid, _bindings jsonb, _tables jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s text; t text; r jsonb; bad boolean; fx jsonb := coalesce(_bindings->'effects','[]'::jsonb); gd jsonb := coalesce(_bindings->'guards','[]'::jsonb); pairs jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_tables)<>'object' OR jsonb_typeof(_bindings->'relations')<>'array' OR jsonb_typeof(_bindings->'rules')<>'array' OR jsonb_typeof(fx)<>'array' OR jsonb_typeof(gd)<>'array' THEN RAISE EXCEPTION 'INVALID_BINDINGS'; END IF;
 FOR s,t IN SELECT key,value FROM jsonb_each_text(_tables) LOOP
  IF s !~ '^[a-z0-9_]{1,40}$' OR t <> 'sx_v2' || substring(replace(_project::text,'-','') from 1 for 10) || '_' || s OR NOT EXISTS(SELECT 1 FROM public.saas_schema_versions WHERE project_id=_project AND status='applied' AND t=ANY(created_tables)) THEN RAISE EXCEPTION 'TABLE_OUT_OF_SCOPE'; END IF;
 END LOOP;
 FOR r IN SELECT x FROM jsonb_array_elements(_bindings->'relations') x LOOP
  IF NOT (_tables ? (r->>'from') AND _tables ? (r->>'to')) OR r->>'column' !~ '^[a-z][a-z0-9_]{0,62}$' THEN RAISE EXCEPTION 'INVALID_RELATION'; END IF;
  EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I c WHERE c.%I IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.%I p WHERE p.user_id=c.user_id AND p.id::text=c.%I))',_tables->>(r->>'from'),r->>'column',_tables->>(r->>'to'),r->>'column') INTO bad;
  IF bad THEN RAISE EXCEPTION 'EXISTING_RELATIONS_INVALID'; END IF;
 END LOOP;
 -- Effects: only this project's tables and existing columns, never a chain.
 FOR r IN SELECT x FROM jsonb_array_elements(fx) x LOOP
  IF NOT (_tables ? (r->>'entity') AND _tables ? (r->>'to')) OR r->>'entity' = r->>'to' OR r->>'id' IS NULL
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(fx) o WHERE o->>'entity' = r->>'to') THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
  IF r->>'kind'='adjust' THEN
   IF r->>'sign' NOT IN ('1','-1') OR r->>'column' IS NULL OR r->>'quantity_column' IS NULL OR r->>'target_column' IS NULL THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
   pairs := jsonb_build_array(jsonb_build_array(r->>'entity',r->>'column'),jsonb_build_array(r->>'entity',r->>'quantity_column'),jsonb_build_array(r->>'to',r->>'target_column'),jsonb_build_array(r->>'entity',r->>'when_column'));
  ELSIF r->>'kind'='create' THEN
   IF r->>'when_column' IS NULL OR r->>'when_value' IS NULL OR jsonb_typeof(r->'set')<>'array' OR jsonb_array_length(r->'set')=0
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(r->'set') y WHERE y->>'column' IS NULL OR y->>'from' NOT IN ('field','record','today','now','literal') OR (y->>'from'='field' AND y->>'source_column' IS NULL)) THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
   SELECT jsonb_build_array(jsonb_build_array(r->>'entity',r->>'when_column')) || coalesce(jsonb_agg(jsonb_build_array(r->>'to',y->>'column')),'[]'::jsonb) || coalesce(jsonb_agg(jsonb_build_array(r->>'entity',y->>'source_column')) FILTER (WHERE y->>'from'='field'),'[]'::jsonb) INTO pairs FROM jsonb_array_elements(r->'set') y;
  ELSE RAISE EXCEPTION 'INVALID_EFFECT';
  END IF;
  FOR s,t IN SELECT p->>0,p->>1 FROM jsonb_array_elements(pairs) p LOOP
   IF t IS NOT NULL AND NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=_tables->>s AND column_name=t) THEN RAISE EXCEPTION 'INVALID_EFFECT'; END IF;
  END LOOP;
 END LOOP;
 -- Record rules: only this project's tables, existing columns and the closed set of kinds.
 FOR r IN SELECT x FROM jsonb_array_elements(gd) x LOOP
  IF NOT (_tables ? (r->>'entity')) OR r->>'kind' IS NULL OR r->>'kind' NOT IN ('check','lock','forward') OR coalesce(r->>'message','')='' OR length(r->>'message')>300 OR r->>'column' IS NULL
   OR (r->>'kind'='check' AND (r->>'operator' IS NULL OR r->>'operator' NOT IN ('gte','gt','lte','lt') OR (r->>'right_column' IS NULL) <> coalesce(jsonb_typeof(r->'literal')='number',false)))
   OR (r->>'kind'='lock' AND r->>'value' IS NULL)
   OR (r->>'kind'='forward' AND coalesce(jsonb_typeof(r->'options'),'')<>'array') THEN RAISE EXCEPTION 'INVALID_GUARD'; END IF;
  FOR t IN SELECT c FROM unnest(ARRAY[r->>'column', r->>'right_column']) c WHERE c IS NOT NULL LOOP
   IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=_tables->>(r->>'entity') AND column_name=t) THEN RAISE EXCEPTION 'INVALID_GUARD'; END IF;
  END LOOP;
 END LOOP;
 INSERT INTO public.nx_saas_business(project_id,bindings,tables) VALUES(_project,_bindings,_tables) ON CONFLICT(project_id) DO UPDATE SET bindings=EXCLUDED.bindings,tables=EXCLUDED.tables,updated_at=now();
 FOR s,t IN SELECT key,value FROM jsonb_each_text(_tables) LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS nx_business_guard ON public.%I',t);
  EXECUTE format('CREATE TRIGGER nx_business_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.nx_saas_business_guard(%L,%L)',t,_project::text,s);
  EXECUTE format('DROP TRIGGER IF EXISTS nx_business_effects ON public.%I',t);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(fx) o WHERE o->>'entity'=s) THEN
   EXECUTE format('CREATE TRIGGER nx_business_effects AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.nx_saas_business_effects(%L,%L)',t,_project::text,s);
  END IF;
 END LOOP;
END;
$function$;