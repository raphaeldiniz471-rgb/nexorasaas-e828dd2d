-- 1. Ensure correct GRANTs
GRANT SELECT ON public.resource_usage TO authenticated;
GRANT SELECT ON public.time_audit_logs TO authenticated;
GRANT ALL ON public.resource_usage TO service_role;
GRANT ALL ON public.time_audit_logs TO service_role;

-- 2. Refine RLS: User should NOT be able to INSERT or UPDATE directly
-- We use a SECURITY DEFINER function for resets and updates happen via consumeResource (service_role)
DROP POLICY IF EXISTS "Users can view their own resource usage" ON public.resource_usage;
CREATE POLICY "Users can view their own resource usage" ON public.resource_usage FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view their own audit logs" ON public.time_audit_logs;
CREATE POLICY "Users can view their own audit logs" ON public.time_audit_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 3. Ensure RLS is active
ALTER TABLE public.resource_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_audit_logs ENABLE ROW LEVEL SECURITY;
