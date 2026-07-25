-- 1) Colunas de tenant (nullable primeiro para backfill)
ALTER TABLE public.saas_records       ADD COLUMN IF NOT EXISTS tenant_id uuid, ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.saas_events        ADD COLUMN IF NOT EXISTS tenant_id uuid, ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.saas_entity_defs   ADD COLUMN IF NOT EXISTS tenant_id uuid, ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.saas_kpi_snapshots ADD COLUMN IF NOT EXISTS tenant_id uuid, ADD COLUMN IF NOT EXISTS organization_id uuid;

-- 2) Backfill a partir da organização do projeto
DO $$
DECLARE t text; orphan bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['saas_records','saas_events','saas_entity_defs','saas_kpi_snapshots'] LOOP
    EXECUTE format($f$
      UPDATE public.%I s
         SET organization_id = COALESCE(s.organization_id, p.organization_id, o.id),
             tenant_id       = COALESCE(s.tenant_id, p.organization_id, o.id)
        FROM public.ai_builder_projects p
        LEFT JOIN public.organizations o
          ON o.project_id = p.id AND o.is_primary = true
       WHERE p.id = s.project_id
    $f$, t);
    EXECUTE format('SELECT count(*) FROM public.%I WHERE tenant_id IS NULL OR organization_id IS NULL', t) INTO orphan;
    IF orphan > 0 THEN
      RAISE EXCEPTION 'TENANT_BACKFILL_FAILED: % linhas sem organização em %', orphan, t;
    END IF;
  END LOOP;
END $$;

-- 3) NOT NULL + FKs
ALTER TABLE public.saas_records       ALTER COLUMN tenant_id SET NOT NULL, ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.saas_events        ALTER COLUMN tenant_id SET NOT NULL, ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.saas_entity_defs   ALTER COLUMN tenant_id SET NOT NULL, ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.saas_kpi_snapshots ALTER COLUMN tenant_id SET NOT NULL, ALTER COLUMN organization_id SET NOT NULL;

ALTER TABLE public.saas_records       ADD CONSTRAINT saas_records_tenant_fkey FOREIGN KEY (tenant_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.saas_records       ADD CONSTRAINT saas_records_org_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.saas_events        ADD CONSTRAINT saas_events_tenant_fkey FOREIGN KEY (tenant_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.saas_events        ADD CONSTRAINT saas_events_org_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.saas_entity_defs   ADD CONSTRAINT saas_entity_defs_tenant_fkey FOREIGN KEY (tenant_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.saas_entity_defs   ADD CONSTRAINT saas_entity_defs_org_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.saas_kpi_snapshots ADD CONSTRAINT saas_kpi_tenant_fkey FOREIGN KEY (tenant_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.saas_kpi_snapshots ADD CONSTRAINT saas_kpi_org_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;

-- 4) Índices
CREATE INDEX IF NOT EXISTS saas_records_tenant_idx ON public.saas_records(tenant_id);
CREATE INDEX IF NOT EXISTS saas_records_org_idx ON public.saas_records(organization_id);
CREATE INDEX IF NOT EXISTS saas_records_project_tenant_idx ON public.saas_records(project_id, tenant_id);
CREATE INDEX IF NOT EXISTS saas_records_entity_tenant_idx ON public.saas_records(entity_key, tenant_id);
CREATE INDEX IF NOT EXISTS saas_records_created_tenant_idx ON public.saas_records(created_at, tenant_id);

CREATE INDEX IF NOT EXISTS saas_events_tenant_idx ON public.saas_events(tenant_id);
CREATE INDEX IF NOT EXISTS saas_events_org_idx ON public.saas_events(organization_id);
CREATE INDEX IF NOT EXISTS saas_events_project_tenant_idx ON public.saas_events(project_id, tenant_id);
CREATE INDEX IF NOT EXISTS saas_events_created_tenant_idx ON public.saas_events(created_at, tenant_id);

CREATE INDEX IF NOT EXISTS saas_entity_defs_tenant_idx ON public.saas_entity_defs(tenant_id);
CREATE INDEX IF NOT EXISTS saas_entity_defs_org_idx ON public.saas_entity_defs(organization_id);
CREATE INDEX IF NOT EXISTS saas_entity_defs_project_tenant_idx ON public.saas_entity_defs(project_id, tenant_id);
CREATE INDEX IF NOT EXISTS saas_entity_defs_entity_tenant_idx ON public.saas_entity_defs(entity_key, tenant_id);
CREATE INDEX IF NOT EXISTS saas_entity_defs_created_tenant_idx ON public.saas_entity_defs(created_at, tenant_id);

CREATE INDEX IF NOT EXISTS saas_kpi_tenant_idx ON public.saas_kpi_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS saas_kpi_org_idx ON public.saas_kpi_snapshots(organization_id);
CREATE INDEX IF NOT EXISTS saas_kpi_project_tenant_idx ON public.saas_kpi_snapshots(project_id, tenant_id);

-- 5) RLS por tenant (mantendo posse do owner)
CREATE OR REPLACE FUNCTION public.is_tenant_member(_org_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.organizations WHERE id = _org_id AND owner_id = _user_id)
      OR EXISTS (SELECT 1 FROM public.organization_members WHERE organization_id = _org_id AND user_id = _user_id);
$$;

DROP POLICY IF EXISTS "saas_records_owner_all" ON public.saas_records;
DROP POLICY IF EXISTS "saas_events_owner_all" ON public.saas_events;
DROP POLICY IF EXISTS "saas_entity_defs_owner_all" ON public.saas_entity_defs;
DROP POLICY IF EXISTS "saas_kpi_snapshots_owner_all" ON public.saas_kpi_snapshots;

CREATE POLICY "saas_records_tenant_all" ON public.saas_records FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid())) WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()) AND owner_id = auth.uid());
CREATE POLICY "saas_events_tenant_all" ON public.saas_events FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid())) WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()) AND owner_id = auth.uid());
CREATE POLICY "saas_entity_defs_tenant_all" ON public.saas_entity_defs FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid())) WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()) AND owner_id = auth.uid());
CREATE POLICY "saas_kpi_tenant_all" ON public.saas_kpi_snapshots FOR ALL TO authenticated
  USING (public.is_tenant_member(tenant_id, auth.uid())) WITH CHECK (public.is_tenant_member(tenant_id, auth.uid()) AND owner_id = auth.uid());