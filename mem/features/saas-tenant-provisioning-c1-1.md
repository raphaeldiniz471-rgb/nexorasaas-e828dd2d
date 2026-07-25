---
name: SaaS Tenant Auto Provisioning (C1.1)
description: Todo projeto SaaS nasce com organização principal + owner membership; production_ready depende do tenant provisionado
type: feature
---

Autoridade única: `provisionSaaSTenant({ supabase, projectId, ownerId, projectName })` em `src/lib/saas-tenant-provisioning.server.ts`.

Fluxo: projectId + ownerId → verifica organização principal → cria `organizations` (`is_primary = true`) → cria `organization_members` (role `owner`, permissions `["*"]`) → grava `ai_builder_projects.organization_id` → retorna `{ organizationId, tenantId, ownerMembershipId }`.

Idempotência garantida por índices únicos:
- `organizations_primary_per_project_uidx` — uma única organização primária por projeto.
- `organization_members_unique_member_uidx` — um membro por organização.

Pontos de integração:
- `createProject` (`ai-builder.functions.ts`) — provisiona no nascimento do projeto.
- `generateAndPersistSystem` (`system-spec.functions.ts`) — provisiona antes do dispatch do pipeline e injeta `spec.tenantProvisioning`.

Contexto inicial: `getDefaultTenantContext({ supabase, projectId, userId? })` em `tenant-context.server.ts`; `TenantContext` agora sempre carrega `tenantId` (= organizationId).

Gate bloqueante: `src/lib/tenant-provisioning-gate.server.ts`
- `auditTenantProvisioningSpec(spec)` — usado no agente `tenant_provisioning` do `saas-pipeline.server.ts`.
- `auditTenantProvisioningDb({ supabase, projectId })` — verificação real no banco.
- Códigos: `PROJECT_WITHOUT_TENANT`, `TENANT_WITHOUT_OWNER`, `ORGANIZATION_WITHOUT_MEMBERSHIP`, `SAAS_READY_WITHOUT_TENANT`.

Orquestrador: check `tenant_provisioning` em `nexora-orchestrator.server.ts`; `production_ready` só aprova com tenant provisionado.

Testes: `src/lib/__tests__/tenant-provisioning-gate.test.ts`.
