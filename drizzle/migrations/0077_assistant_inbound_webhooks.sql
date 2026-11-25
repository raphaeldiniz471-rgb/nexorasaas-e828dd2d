CREATE TABLE public.assistant_webhook_endpoints (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 automation_id uuid NOT NULL UNIQUE REFERENCES public.assistant_automations(id) ON DELETE CASCADE,
 revision uuid NOT NULL DEFAULT gen_random_uuid(),
 status text NOT NULL DEFAULT 'paused' CHECK (status IN ('active','paused')),
 secret_ciphertext text NOT NULL,
 bindings jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(bindings) = 'array'),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT (id,user_id,automation_id,revision,status,bindings,created_at,updated_at) ON public.assistant_webhook_endpoints TO authenticated;
GRANT ALL ON public.assistant_webhook_endpoints TO service_role;
ALTER TABLE public.assistant_webhook_endpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY webhook_endpoints_owner_read ON public.assistant_webhook_endpoints FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.assistant_webhook_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 endpoint_id uuid NOT NULL REFERENCES public.assistant_webhook_endpoints(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 revision uuid NOT NULL,
 event_key text NOT NULL CHECK (length(event_key) BETWEEN 1 AND 128),
 body_hash text NOT NULL,
 payload_ciphertext text,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','success','error','rejected')),
 result_code text,
 received_at timestamptz NOT NULL DEFAULT now(),
 started_at timestamptz,
 completed_at timestamptz,
 UNIQUE(endpoint_id,event_key)
);
GRANT SELECT (id,endpoint_id,user_id,status,result_code,received_at,started_at,completed_at) ON public.assistant_webhook_events TO authenticated;
GRANT ALL ON public.assistant_webhook_events TO service_role;
ALTER TABLE public.assistant_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY webhook_events_owner_read ON public.assistant_webhook_events FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX webhook_events_queue ON public.assistant_webhook_events(endpoint_id,received_at,id) WHERE status IN ('pending','running');

CREATE FUNCTION public.assistant_configure_webhook(_automation uuid,_user uuid,_version timestamptz,_ciphertext text,_bindings jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.assistant_automations; endpoint uuid;
BEGIN
 SELECT * INTO a FROM public.assistant_automations WHERE id=_automation AND user_id=_user FOR UPDATE;
 IF a.id IS NULL OR a.updated_at<>_version OR a.schedule_kind<>'manual' OR a.processing_status='running' THEN RAISE EXCEPTION 'configuration_changed'; END IF;
 IF left(_ciphertext,9)<>'nxsec_v1.' OR octet_length(_ciphertext)>8192 OR jsonb_typeof(_bindings)<>'array' OR jsonb_array_length(_bindings)>20 THEN RAISE EXCEPTION 'invalid_configuration'; END IF;
 INSERT INTO public.assistant_webhook_endpoints(user_id,automation_id,secret_ciphertext,bindings)
 VALUES(_user,_automation,_ciphertext,_bindings)
 ON CONFLICT(automation_id) DO UPDATE SET secret_ciphertext=excluded.secret_ciphertext,bindings=excluded.bindings,status='paused',revision=gen_random_uuid(),updated_at=now()
 RETURNING id INTO endpoint;
 RETURN endpoint;
END $$;
REVOKE ALL ON FUNCTION public.assistant_configure_webhook(uuid,uuid,timestamptz,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assistant_configure_webhook(uuid,uuid,timestamptz,text,jsonb) TO service_role;

CREATE FUNCTION public.assistant_accept_webhook(_endpoint uuid,_revision uuid,_key text,_hash text,_payload text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e public.assistant_webhook_endpoints; previous public.assistant_webhook_events; event_uuid uuid;
BEGIN
 SELECT * INTO e FROM public.assistant_webhook_endpoints WHERE id=_endpoint FOR UPDATE;
 IF e.id IS NULL OR e.status<>'active' OR e.revision<>_revision THEN RETURN jsonb_build_object('code','inactive'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.assistant_automations WHERE id=e.automation_id AND user_id=e.user_id AND status='active' AND schedule_kind='manual') THEN RETURN jsonb_build_object('code','inactive'); END IF;
 SELECT * INTO previous FROM public.assistant_webhook_events WHERE endpoint_id=e.id AND event_key=_key;
 IF previous.id IS NOT NULL THEN RETURN jsonb_build_object('code',CASE WHEN previous.body_hash=_hash THEN 'duplicate' ELSE 'conflict' END); END IF;
 IF (SELECT count(*) FROM public.assistant_webhook_events WHERE endpoint_id=e.id AND received_at>now()-interval '1 minute')>=30
 OR (SELECT count(*) FROM public.assistant_webhook_events WHERE endpoint_id=e.id AND status IN ('pending','running'))>=100 THEN RETURN jsonb_build_object('code','limited'); END IF;
 IF left(_payload,9)<>'nxsec_v1.' OR octet_length(_payload)>100000 OR length(_key)>128 THEN RAISE EXCEPTION 'invalid_event'; END IF;
 INSERT INTO public.assistant_webhook_events(endpoint_id,user_id,revision,event_key,body_hash,payload_ciphertext)
 VALUES(e.id,e.user_id,e.revision,_key,_hash,_payload) RETURNING id INTO event_uuid;
 RETURN jsonb_build_object('code','accepted');
END $$;
REVOKE ALL ON FUNCTION public.assistant_accept_webhook(uuid,uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assistant_accept_webhook(uuid,uuid,text,text,text) TO service_role;

CREATE FUNCTION public.assistant_claim_webhook(_endpoint uuid)
RETURNS SETOF public.assistant_webhook_events LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e public.assistant_webhook_endpoints;
BEGIN
 SELECT * INTO e FROM public.assistant_webhook_endpoints WHERE id=_endpoint FOR UPDATE;
 IF e.id IS NULL OR e.status<>'active' THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.assistant_automations WHERE id=e.automation_id AND user_id=e.user_id AND status='active' AND schedule_kind='manual' AND processing_status<>'running') THEN RETURN; END IF;
 IF EXISTS(SELECT 1 FROM public.assistant_webhook_events WHERE endpoint_id=e.id AND status='running') THEN RETURN; END IF;
 UPDATE public.assistant_webhook_events SET status='rejected',result_code='configuration_changed_or_expired',completed_at=now(),payload_ciphertext=NULL
 WHERE endpoint_id=e.id AND status='pending' AND (revision<>e.revision OR received_at<now()-interval '24 hours');
 RETURN QUERY UPDATE public.assistant_webhook_events SET status='running',started_at=now()
 WHERE id=(SELECT id FROM public.assistant_webhook_events WHERE endpoint_id=e.id AND status='pending' ORDER BY received_at,id LIMIT 1 FOR UPDATE SKIP LOCKED)
 RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.assistant_claim_webhook(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assistant_claim_webhook(uuid) TO service_role;