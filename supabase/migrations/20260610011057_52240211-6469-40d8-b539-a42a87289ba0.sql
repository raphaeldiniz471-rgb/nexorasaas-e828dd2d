
REVOKE EXECUTE ON FUNCTION public.nexora_ensure_daily(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nexora_consume_credits(uuid,int,text,text,uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nexora_grant_bonus(uuid,int,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.nexora_next_reset() FROM PUBLIC, anon, authenticated;
