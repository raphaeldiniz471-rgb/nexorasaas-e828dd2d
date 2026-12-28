REVOKE ALL ON TABLE public.assistant_webhook_endpoints FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.assistant_webhook_events FROM PUBLIC, anon, authenticated;
REVOKE ALL (id,user_id,automation_id,revision,status,secret_ciphertext,bindings,created_at,updated_at,approved_config) ON public.assistant_webhook_endpoints FROM PUBLIC,anon,authenticated;
REVOKE ALL (id,endpoint_id,user_id,revision,event_key,body_hash,payload_ciphertext,status,result_code,received_at,started_at,completed_at) ON public.assistant_webhook_events FROM PUBLIC,anon,authenticated;
GRANT SELECT (id,user_id,automation_id,revision,status,bindings,created_at,updated_at) ON public.assistant_webhook_endpoints TO authenticated;
GRANT SELECT (id,endpoint_id,user_id,status,result_code,received_at,started_at,completed_at) ON public.assistant_webhook_events TO authenticated;
GRANT ALL ON public.assistant_webhook_endpoints TO service_role;
GRANT ALL ON public.assistant_webhook_events TO service_role;