DROP POLICY IF EXISTS "nokb_read_decision_rules" ON public.decision_rules;
DROP POLICY IF EXISTS "nbd_read_auth" ON public.nexora_brain_decisions;
GRANT ALL ON public.decision_rules TO service_role;
GRANT ALL ON public.nexora_brain_decisions TO service_role;