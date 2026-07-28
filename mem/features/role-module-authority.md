---
name: Role Module Authority
description: Fonte única de permissões por perfil derivada do Documento Mestre; elimina ROLE_EXPERIENCE_FAILED por dashboards idênticos
type: feature
---
`src/lib/role-module-authority.server.ts` é a ÚNICA autoridade de permissões.
`resolveRoleModuleAccess(md, modules, extraRoles?)` classifica cada perfil (governance, management, specialist, operations, self_service), mapeia domínios de módulo e concede apenas os módulos com afinidade real; verbos vêm de `md.users.permissions` (verbos PT → CRUD + approve). Perfil sem permissões declaradas = zero módulos. Módulo sem perfil afim recai no perfil de maior autoridade.

Consumidores: `feature-engine.server.ts` (`buildPermissions`), `business-rules-engine.server.ts`, `role-experience-engine.server.ts` (`roleHasModule` exige lista não vazia com verbo válido; perfis-base owner/admin só quando não há governança declarada).

Auditoria de diferenças: `role-experience-difference-audit.server.ts` (inventário por perfil + similaridade por dimensão + offenders), anexada ao relatório `role_experience` do pipeline.
Testes: `src/lib/role-module-authority.test.ts`.
