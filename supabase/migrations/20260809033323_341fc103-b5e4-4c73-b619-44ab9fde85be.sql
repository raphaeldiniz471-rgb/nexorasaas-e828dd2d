-- POLICIES (TENANT ISOLATION - RESTANTE)
DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for opportunities" ON public.orbita_opportunities;
    CREATE POLICY "Tenant isolation for opportunities" ON public.orbita_opportunities 
        FOR ALL TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for tickets" ON public.orbita_tickets;
    CREATE POLICY "Tenant isolation for tickets" ON public.orbita_tickets 
        FOR ALL TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for audit" ON public.orbita_audit_logs;
    CREATE POLICY "Tenant isolation for audit" ON public.orbita_audit_logs 
        FOR SELECT TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;
