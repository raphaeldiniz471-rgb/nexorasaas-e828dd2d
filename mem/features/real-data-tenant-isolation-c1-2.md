---
name: Real Data Tenant Isolation (C1.2)
description: Tabelas físicas do SaaS (saas_records/events/entity_defs/kpi_snapshots) exigem tenant_id + organization_id; toda query e side-effect passa pelo tenant real.
type: feature
---

Banco (migration C1.2):
- `saas_records`, `saas_events`, `saas_entity_defs`, `saas_kpi_snapshots` têm `tenant_id` e `organization_id` NOT NULL → `organizations(id) ON DELETE CASCADE`.
- Backfill via `ai_builder_projects.organization_id` / organização primária; migration falha se sobrar órfão.
- Índices: `tenant_id`, `organization_id`, `(project_id, tenant_id)`, `(entity_key, tenant_id)`, `(created_at, tenant_id)`.
- RLS: policies `*_tenant_all` usando `public.is_tenant_member(tenant_id, auth.uid())`; WITH CHECK exige também `owner_id = auth.uid()`.

Aplicação:
- `business-logic.functions.ts`: `resolveTenantId()` (via `getDefaultTenantContext`) em todo handler; toda query/insert/update/delete filtra por `tenant_id`.
- `business-logic/event-engine.ts`: `EntityLifecycleInput.tenantId` obrigatório; inserts em `saas_records`/`saas_events`/`saas_kpi_snapshots`/`saas_entity_defs` carregam `tenant_id` + `organization_id`; `runtime.emit(...)` recebe `tenantId`/`organizationId`/`projectId`/`userId`.
- `database-engine.server.ts`: `tenantColumn = "tenant_id"` (nunca `owner_id`); junction/integration/history geradas com `tenant_id`, índice de tenant e policy por organização.
