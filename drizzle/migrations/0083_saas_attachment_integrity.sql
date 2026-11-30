ALTER TABLE public.nx_saas_attachments ADD COLUMN ready boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.nx_saas_attachment_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE cfg public.nx_saas_business; found boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.project_id::text || ':' || NEW.user_id::text,0));
 SELECT * INTO cfg FROM public.nx_saas_business WHERE project_id=NEW.project_id;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(cfg.bindings->'attachments') a WHERE a->>'id'=NEW.capability AND a->>'entity'=NEW.entity) THEN RAISE EXCEPTION 'ATTACHMENT_NOT_DECLARED' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id<>OLD.id OR NEW.project_id<>OLD.project_id OR NEW.user_id<>OLD.user_id OR NEW.entity<>OLD.entity OR NEW.record_id<>OLD.record_id OR NEW.path<>OLD.path OR NEW.capability<>OLD.capability) THEN RAISE EXCEPTION 'IMMUTABLE_ATTACHMENT' USING ERRCODE='23514'; END IF;
 IF NEW.path <> NEW.project_id::text || '/' || NEW.user_id::text || '/' || NEW.id::text THEN RAISE EXCEPTION 'INVALID_ATTACHMENT_PATH'; END IF;
 EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I WHERE user_id=$1 AND id=$2)',cfg.tables->>NEW.entity) INTO found USING NEW.user_id,NEW.record_id;
 IF NOT found THEN RAISE EXCEPTION 'RECORD_NOT_OWNED' USING ERRCODE='23503'; END IF;
 IF TG_OP='INSERT' AND (SELECT count(*) FROM public.nx_saas_attachments WHERE project_id=NEW.project_id AND user_id=NEW.user_id AND entity=NEW.entity AND record_id=NEW.record_id)>=20 THEN RAISE EXCEPTION 'ATTACHMENT_LIMIT' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.nx_saas_attachment_guard() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nx_saas_attachment_guard() TO service_role;
CREATE TRIGGER nx_attachment_guard BEFORE INSERT OR UPDATE ON public.nx_saas_attachments FOR EACH ROW EXECUTE FUNCTION public.nx_saas_attachment_guard();