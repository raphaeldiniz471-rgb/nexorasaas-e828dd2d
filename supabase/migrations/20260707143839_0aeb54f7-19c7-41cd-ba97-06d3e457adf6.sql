
REVOKE ALL ON FUNCTION public.nexora_creative_claim_jobs(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexora_creative_claim_jobs(integer) TO service_role;
