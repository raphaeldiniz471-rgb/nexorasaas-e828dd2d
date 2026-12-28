
REVOKE EXECUTE ON FUNCTION public.credit_wallet_ensure(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credit_grant_purchase(uuid, integer, text, text, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet_ensure(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_grant_purchase(uuid, integer, text, text, jsonb) TO service_role;
