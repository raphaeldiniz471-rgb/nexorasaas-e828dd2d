REVOKE EXECUTE ON FUNCTION public.ai_builder_create_version(uuid, uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ai_builder_set_active_version(uuid, uuid, uuid) FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.crm_log_client_created() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.crm_log_payment_activity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.crm_log_project_activity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.crm_sync_project_appointment() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nx_on_new_message() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.nexora_admin_adjust(uuid, uuid, integer, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nexora_admin_set_balance(uuid, uuid, integer, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nexora_consume_credits(uuid, integer, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nexora_ensure_daily(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nexora_grant_bonus(uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_admin_adjust(uuid, uuid, integer, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.nexora_admin_set_balance(uuid, uuid, integer, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.nexora_consume_credits(uuid, integer, text, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.nexora_ensure_daily(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.nexora_grant_bonus(uuid, integer, text) TO service_role;

ALTER FUNCTION public.nexora_next_reset() SET search_path = public;

DROP POLICY IF EXISTS "chat read" ON storage.objects;
CREATE POLICY "chat read own folder" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'nx-chat'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin')
  )
);