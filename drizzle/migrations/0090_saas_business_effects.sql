CREATE TABLE public.nx_saas_effect_runs (project_id uuid NOT NULL REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE, user_id uuid NOT NULL, effect_id text NOT NULL, record_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (project_id,user_id,effect_id,record_id));
REVOKE ALL ON public.nx_saas_effect_runs FROM anon, authenticated;
GRANT ALL ON public.nx_saas_effect_runs TO service_role;
ALTER TABLE public.nx_saas_effect_runs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.nx_saas_business_effects() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE cfg public.nx_saas_business; pid uuid := TG_ARGV[0]::uuid; slug text := TG_ARGV[1]; r jsonb; m jsonb; v jsonb; prior jsonb; payload jsonb; owner uuid; rid uuid; sg numeric; op text; np text; oq numeric; nq numeric; n integer; tbl text; cols text; obj jsonb;
 uu constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
BEGIN
 -- A record changed by an automation never fires another automation.
 IF pg_trigger_depth() > 1 THEN RETURN NULL; END IF;
 SELECT * INTO cfg FROM public.nx_saas_business WHERE project_id=pid;
 IF NOT FOUND THEN RETURN NULL; END IF;
 prior := CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END;
 payload := CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END;
 owner := (coalesce(payload,prior)->>'user_id')::uuid; rid := (coalesce(payload,prior)->>'id')::uuid;
 FOR r IN SELECT x FROM jsonb_array_elements(coalesce(cfg.bindings->'effects','[]'::jsonb)) x WHERE x->>'entity'=slug LOOP
  tbl := cfg.tables->>(r->>'to');
  IF tbl IS NULL THEN CONTINUE; END IF;
  IF r->>'kind'='adjust' THEN
   sg := (r->>'sign')::numeric;
   op := prior->>(r->>'column'); np := payload->>(r->>'column');
   IF op IS NOT NULL AND op !~ uu THEN op := NULL; END IF;
   IF np IS NOT NULL AND np !~ uu THEN np := NULL; END IF;
   oq := CASE WHEN prior IS NULL OR (r->>'when_column' IS NOT NULL AND prior->>(r->>'when_column') IS DISTINCT FROM r->>'when_value') THEN 0 ELSE coalesce((prior->>(r->>'quantity_column'))::numeric,0) END;
   nq := CASE WHEN payload IS NULL OR (r->>'when_column' IS NOT NULL AND payload->>(r->>'when_column') IS DISTINCT FROM r->>'when_value') THEN 0 ELSE coalesce((payload->>(r->>'quantity_column'))::numeric,0) END;
   FOR v IN SELECT y FROM jsonb_array_elements(CASE WHEN op IS NOT DISTINCT FROM np THEN jsonb_build_array(jsonb_build_object('p',np,'d',sg*(nq-oq))) ELSE jsonb_build_array(jsonb_build_object('p',op,'d',-sg*oq),jsonb_build_object('p',np,'d',sg*nq)) END) y LOOP
    IF v->>'p' IS NOT NULL AND (v->>'d')::numeric <> 0 THEN
     EXECUTE format('UPDATE public.%I SET %I = coalesce(%I,0) + $1 WHERE user_id=$2 AND id=$3 AND coalesce(%I,0) + $1 >= 0',tbl,r->>'target_column',r->>'target_column',r->>'target_column') USING (v->>'d')::numeric,owner,(v->>'p')::uuid;
     GET DIAGNOSTICS n = ROW_COUNT;
     IF n = 0 THEN RAISE EXCEPTION 'NX_INSUFFICIENT' USING ERRCODE='23514'; END IF;
    END IF;
   END LOOP;
  ELSIF r->>'kind'='create' THEN
   IF TG_OP='DELETE' THEN
    DELETE FROM public.nx_saas_effect_runs WHERE project_id=pid AND user_id=owner AND effect_id=r->>'id' AND record_id=rid;
   ELSIF payload->>(r->>'when_column') = r->>'when_value' AND (prior IS NULL OR prior->>(r->>'when_column') IS DISTINCT FROM r->>'when_value') THEN
    INSERT INTO public.nx_saas_effect_runs(project_id,user_id,effect_id,record_id) VALUES(pid,owner,r->>'id',rid) ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 1 THEN
     obj := jsonb_build_object('id',gen_random_uuid(),'user_id',owner); cols := 'id,user_id';
     FOR m IN SELECT y FROM jsonb_array_elements(r->'set') y LOOP
      v := CASE m->>'from' WHEN 'field' THEN payload->(m->>'source_column') WHEN 'record' THEN to_jsonb(rid::text) WHEN 'today' THEN to_jsonb((now() AT TIME ZONE 'America/Sao_Paulo')::date) WHEN 'now' THEN to_jsonb(now()) WHEN 'literal' THEN m->'value' END;
      IF v IS NOT NULL AND v <> 'null'::jsonb THEN obj := obj || jsonb_build_object(m->>'column',v); cols := cols || ',' || quote_ident(m->>'column'); END IF;
     END LOOP;
     EXECUTE format('INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_record(NULL::public.%I,$1)',tbl,cols,cols,tbl) USING obj;
    END IF;
   END IF;
  END IF;
 END LOOP;
 RETURN NULL;
END;
$fn$;
REVOKE ALL ON FUNCTION public.nx_saas_business_effects() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nx_saas_business_effects() TO service_role;

CREATE OR REPLACE FUNCTION public.nx_saas_install_business(_project uuid,_bindings jsonb,_tables jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE s text; t text; r jsonb; bad boolean; fx jsonb := coalesce(_bindings->'effects','[]'::jsonb); pairs jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_tables)<>'object' OR jsonb_typeof(_bindings->'relations')<>'array' OR jsonb_typeof(_bindings->'rules')<>'array' OR jsonb_typeof(fx)<>'array' THEN RAISE EXCEPTION 'INVALID_BINDINGS'; END IF;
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
$fn$;
REVOKE ALL ON FUNCTION public.nx_saas_install_business(uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nx_saas_install_business(uuid,jsonb,jsonb) TO service_role;