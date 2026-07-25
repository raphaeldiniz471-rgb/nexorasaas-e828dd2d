---
name: SaaS User Identity Isolation (C1.3)
description: Identidade do usuário final do SaaS (saas_users) separada da identidade Nexora; ator obrigatório em toda execução do Runtime
type: feature
---

Tabelas: `saas_users`, `saas_user_sessions`, `saas_user_invites`; `organization_members.saas_user_id`. RLS via `public.is_saas_user_member`.

Autoridades:
- `src/lib/saas-auth.server.ts` — createSaasUser / loginSaasUser / inviteSaasUser / acceptSaasUserInvite / upsertOrganizationMembership.
- `src/lib/tenant-context.server.ts` — `attachActorIdentity()` resolve `actorId`, `actorType` ("saas_user" | "nexora_user") e `actorPermissions` a partir de `saas_users.auth_reference` + membership.
- `src/lib/saas-tenant-provisioning.server.ts` — provisiona o `saas_user` owner e aponta o membership para ele (`ownerSaasUserId`).
- `src/lib/business-runtime-engine.server.ts` — `RuntimeIdentity`, `assertRuntimeActorContext`, `evaluatePermissionMap`; permissão só é decidida dentro do Runtime.
- `src/lib/business-logic/event-engine.ts` — `RuntimeActor` obrigatório em todo executor; persiste `__runtime.identity` em `saas_events`.
- `src/lib/business-logic.functions.ts` — `resolveActingContext()` (tenant + ator) substitui `resolveTenantId`.

Gate: `src/lib/saas-user-identity-gate.server.ts` (`auditSaasUserIdentity`, `auditSaasUserIdentityDb`), agente `saas_user_identity` no `saas-pipeline.server.ts` (BLOCK: `SAAS_USER_IDENTITY_VIOLATION`) e check no `nexora-orchestrator.server.ts` (bloqueia `production_ready`).

Perfis: `role-experience-engine.server.ts` sempre materializa os perfis-base `owner` e `admin`.
