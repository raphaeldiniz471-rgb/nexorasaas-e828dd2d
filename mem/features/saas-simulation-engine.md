---
name: SaaS Simulation Engine + Autonomous QA
description: Camada final que simula personas, jornadas, regras, banco e frontend antes da publicação; bloqueia com SAAS_SIMULATION_FAILED.
type: feature
---
Ordem: ... → Database Intelligence → Frontend Manifest → UI Composer → **saas_simulation** → **autonomous_qa** → publicação.

Arquivos:
- `src/lib/saas-simulation.manifest.ts` — tipos (`scenarios, userJourneys, testCases, simulatedUsers, permissionsTests, workflowTests, failures, recommendations, validationHistory, coverage, signature`), `simulationSlug`, `simulationTestValid`.
- `src/lib/saas-simulation-engine.server.ts` — `buildSimulationManifest(runtime, { schema, frontend })`, `runAutonomousQA(manifest)`, `auditSaaSSimulation(manifest)`.

Regras:
- Todo teste exige `objective/input/expectedResult/evidence`. Personas são simuladas só em memória — nunca inserir dados fictícios no SaaS final.
- Personas vêm de `runtime.permissions`; jornadas de `entity.lifecycle`; regras de `businessRules`; banco de `SchemaManifest` (tabela, RLS, tenant, relacionamentos, policy por perfil); frontend de `FrontendManifest` (tela existe, componente, perfis, ações).
- Falha crítica gera `SimulationFailure` com `responsibleAgent` (database_agent | backend_agent | frontend_agent | ui_composer | business_runtime) + recomendação.
- Autonomous QA: `REPROVED` se houver crítico → pipeline retorna `BLOCK_DELIVERY` com `SAAS_SIMULATION_FAILED`.
- Sem Business Runtime → modo legado (manifest `null`, auditoria ok, QA APPROVED).

Testes: `src/lib/__tests__/saas-simulation-engine.test.ts` (14).
