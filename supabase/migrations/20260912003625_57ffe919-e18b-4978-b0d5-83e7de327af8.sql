DROP POLICY IF EXISTS "domain_orders_own" ON public.domain_orders;
CREATE POLICY "domain_orders_select_own"
ON public.domain_orders
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);
REVOKE INSERT, UPDATE, DELETE ON public.domain_orders FROM authenticated;
GRANT SELECT ON public.domain_orders TO authenticated;
GRANT ALL ON public.domain_orders TO service_role;

DROP POLICY IF EXISTS "Users can create their own usage" ON public.finance_usage;
DROP POLICY IF EXISTS "Users can update their own usage" ON public.finance_usage;
REVOKE INSERT, UPDATE, DELETE ON public.finance_usage FROM authenticated;
GRANT SELECT ON public.finance_usage TO authenticated;
GRANT ALL ON public.finance_usage TO service_role;