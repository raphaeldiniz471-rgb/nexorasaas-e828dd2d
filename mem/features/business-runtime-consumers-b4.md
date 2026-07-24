---
name: Business Runtime Consumers (B4)
description: Bloco B4 — Todo consumidor do SaaS (server functions, CRUD, workers, componentes) DEVE passar pelo Business Runtime via loadBusinessRuntime.
type: feature
---
Fluxo obrigatório de qualquer consumidor:
Request → `loadBusinessRuntime(projectId)` → `runtime.emit(canonical, ctx)` → `RuntimeDecision` → Adapter (`runtimeExecuteEntityLifecycle`) → Persistência em `saas_records`/`saas_events`.

Proibido:
- Query direta em `saas_records` / `saas_entity_defs` / `saas_events` / `saas_kpi_snapshots` sem `loadBusinessRuntime`.
- Import direto de `createBusinessRuntime` (só a Factory constrói).
- Invocar `runtimeExecuteEntityLifecycle` fora do host autorizado (`business-logic.functions.ts` + Runtime internals).
- Iterar `executableRules.rules/forEach/map/filter` para executar regras manualmente.

Enforcement estrutural (BLOCK_DELIVERY):
- Gate: `src/lib/business-runtime-consumer-audit.server.ts` (`auditBusinessRuntimeConsumers`).
- Códigos: CONSUMER_WITHOUT_RUNTIME, SERVER_FUNCTION_WITHOUT_RUNTIME, DIRECT_DATABASE_BEHAVIOR, DIRECT_RULE_EXECUTION, DIRECT_RUNTIME_IMPORT, DIRECT_ADAPTER_INVOCATION.
- Whitelists: `RUNTIME_INTERNALS` (engine/factory/adapter/projections/tipos), `REQUIRED_FACTORY_CONSUMERS` (CRUD central), `DOC_ONLY_MENTIONS` (comentários).

Integração:
- Pipeline SaaS (`saas-pipeline.server.ts`): agente `business_runtime_consumers` bloqueante com `BUSINESS_RUNTIME_CONSUMER_VIOLATION`.
- Orquestrador (`nexora-orchestrator.server.ts`): check `business_runtime_consumers` faz parte do Master Compliance; `production_ready` depende dele.

Testes de regressão:
- `src/lib/__tests__/business-runtime-consumers-b4.test.ts`.
