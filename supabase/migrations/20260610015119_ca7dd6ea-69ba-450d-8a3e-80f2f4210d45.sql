
REVOKE EXECUTE ON FUNCTION public.nexora_admin_adjust(uuid,uuid,integer,integer,text,text) FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.nexora_admin_set_balance(uuid,uuid,integer,integer,text,text) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.nexora_admin_adjust(uuid,uuid,integer,integer,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.nexora_admin_set_balance(uuid,uuid,integer,integer,text,text) TO service_role;
