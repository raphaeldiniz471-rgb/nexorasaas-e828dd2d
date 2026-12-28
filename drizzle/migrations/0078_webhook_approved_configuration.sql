ALTER TABLE public.assistant_webhook_endpoints ADD COLUMN approved_config jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE FUNCTION public.assistant_webhook_config(_automation uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('workflow_def',workflow_def,'action_kind',action_kind,'action_payload',action_payload,'schedule_kind',schedule_kind) FROM public.assistant_automations WHERE id=_automation;
$$;
REVOKE ALL ON FUNCTION public.assistant_webhook_config(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assistant_webhook_config(uuid) TO service_role;
CREATE FUNCTION public.assistant_webhook_config_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.revision<>OLD.revision THEN NEW.approved_config := public.assistant_webhook_config(NEW.automation_id); END IF;
 IF NEW.status='active' AND NEW.approved_config IS DISTINCT FROM public.assistant_webhook_config(NEW.automation_id) THEN RAISE EXCEPTION 'configuration_changed'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER webhook_config_guard BEFORE INSERT OR UPDATE ON public.assistant_webhook_endpoints FOR EACH ROW EXECUTE FUNCTION public.assistant_webhook_config_guard();
CREATE FUNCTION public.assistant_webhook_event_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.assistant_webhook_endpoints;
BEGIN
 IF TG_OP='INSERT' OR (NEW.status='running' AND OLD.status='pending') THEN
  SELECT * INTO e FROM public.assistant_webhook_endpoints WHERE id=NEW.endpoint_id;
  IF e.status<>'active' OR e.revision<>NEW.revision OR e.user_id<>NEW.user_id OR e.approved_config IS DISTINCT FROM public.assistant_webhook_config(e.automation_id) THEN RAISE EXCEPTION 'configuration_changed'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER webhook_event_guard BEFORE INSERT OR UPDATE ON public.assistant_webhook_events FOR EACH ROW EXECUTE FUNCTION public.assistant_webhook_event_guard();