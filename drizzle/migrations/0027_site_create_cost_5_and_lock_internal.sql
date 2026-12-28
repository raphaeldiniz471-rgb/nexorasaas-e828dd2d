UPDATE public.credit_operation_types SET cost=5, min_cost=5, max_cost=5 WHERE code='site.create';
DROP POLICY IF EXISTS "nbdp_read" ON public.nexora_brain_decision_patterns;
DROP POLICY IF EXISTS "nokb_read_validations" ON public.capability_validations;
DROP POLICY IF EXISTS "auth read independence_score" ON public.nexora_brain_independence_score;