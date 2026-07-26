---
name: Business Runtime Intelligence Engine
description: Camada que transforma decisões de produto em lógica operacional real (entidades, estados, regras, workflows, permissões) antes do Database Manifest.
type: feature
---
Ordem no pipeline (`saas-pipeline.server.ts`):
Documento Mestre → Product Reasoning → SaaS Blueprint → **business_runtime** (bloqueante) → Database Engine → Backend → Frontend Manifest → UI Composer → QA.

Arquivos:
- `src/lib/business-runtime.manifest.ts` — tipos do `BusinessRuntimeManifest` (`entities, relationships, businessRules, states, workflows, automations, permissions, validationRules, reasoningHistory, signature`), `runtimeSlug`, `hasJustification`.
- `src/lib/business-runtime-intelligence-engine.server.ts` — `buildBusinessRuntimeManifest(md, blueprint)`, `auditBusinessRuntime(manifest, { databaseTables })`, `runtimeEntityKeys`.

Regras:
- Toda entidade/estado/workflow/automação/permissão/validação exige `why` + `evidence` (MD ou Blueprint). Regra de negócio exige `rule/reason/evidence/affectedEntities`.
- Entidades vêm de `blueprint.essentialModules` (fallback `md.features.modules`); natureza semântica (transactional/scheduling/inventory/catalog/people/content) define campos e ciclo de vida.
- Permissões por tipo de perfil: admin=CRUD+approve+export escopo tenant; staff=create/read/update; cliente=read escopo `own`.
- Auditoria bloqueia com `BUSINESS_RUNTIME_INVALID`: entidade sem propósito, regra sem evidence, workflow impossível, permissão conflitante, estado sem transição válida, banco incapaz de suportar a lógica.
- Sem Documento Mestre → modo legado (manifest `null`, auditoria ok).

Testes: `src/lib/__tests__/business-runtime-intelligence-engine.test.ts` (15).
