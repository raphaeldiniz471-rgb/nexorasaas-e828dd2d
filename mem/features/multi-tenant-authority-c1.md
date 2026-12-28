---
name: Multi-Tenant Authority (C1)
description: Todo SaaS gerado nasce multi-tenant. tenant_id obrigatório em toda tabela de domínio, RLS por organização, TenantContext obrigatório no Runtime.
type: feature
---

**Bloco C1 — Multi-Tenant Authority:**

Infra oficial (schema Nexora):
- `organizations` (project_id, owner_id, name, slug, settings) — 1..N por SaaS.
- `organization_members` (organization_id, user_id, role, permissions).
- Helper `public.is_org_member(_org_id, _user_id)` para RLS sem recursão.

Regra permanente em TODA tabela de domínio gerada pelo `database-engine.server.ts`:
- Coluna `tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`.
- Índices: `<tabela>_tenant_idx`, `<tabela>_tenant_owner_idx`, `<tabela>_active_idx(tenant_id) WHERE deleted_at IS NULL`.
- Policies com `tenant_id IN (owned OR member)` como primeira barreira; owner check só depois.
- Tabelas de infra (`integration`, `history`, `junction`, `audit`) ficam fora do gate.

Runtime (`business-runtime-engine.server.ts`):
- `RuntimeContext` estendido com `projectId`, `tenantId`, `organizationId`, `userId`, `permissions`.
- `assertRuntimeTenantContext(ctx)` lança `MissingRuntimeTenantContextError` antes de qualquer side-effect.

Helper de aplicação: `src/lib/tenant-context.server.ts` (`loadTenantContext`, `MissingTenantContextError`, `assertTenantContext`).

Gate bloqueante: `src/lib/tenant-isolation-gate.server.ts` — audita `DatabaseManifest` e `FrontendManifest` do spec e emite:
- `TABLE_WITHOUT_TENANT_ID`
- `TABLE_WITHOUT_RLS`
- `TABLE_WITHOUT_TENANT_POLICY`
- `TABLE_WITHOUT_TENANT_INDEX`
- `FRONTEND_WITHOUT_TENANT_CONTEXT`

Integração: agente `tenant_isolation` no `saas-pipeline.server.ts` (após `runtime_cache_consistency`) e check `tenant_isolation` no `nexora-orchestrator.server.ts` — reprova `production_ready` se violado.

Testes: `src/lib/__tests__/tenant-isolation-gate.test.ts` (5 cenários bloqueantes).
