---
name: Business Runtime Consumers (B4 · B4.1)
description: Todo handler do SaaS (server functions, CRUD, workers) DEVE passar por loadBusinessRuntime → RuntimeDecision → Adapter. Auditoria é por handler, não por arquivo.
type: feature
---
Fluxo obrigatório de qualquer handler:
Request → `loadBusinessRuntime(projectId)` → `runtime.emit/evaluate(...)` → `RuntimeDecision` → Adapter (`runtimeExecuteEntityLifecycle` / `runtimeSyncEntityDefs` / `runtimeComputeKpis` / `runtimeGenerateRecordImage`) → Persistência.

Handlers migrados (B4.1):
- `saveRecord`, `deleteRecord` → `runtimeExecuteEntityLifecycle`.
- `syncEntityDefs` → `runtimeSyncEntityDefs` (bootstrap runtime).
- `computeKpis` → `runtimeComputeKpis` (bootstrap runtime).
- `generateRecordImage` → `runtimeGenerateRecordImage`.

Proibido:
- Query direta (insert/update/upsert/delete) em `saas_records`/`saas_entity_defs`/`saas_events`/`saas_kpi_snapshots` fora do adapter.
- Import direto de `createBusinessRuntime` (só a Factory constrói).
- Invocar `runtimeExecuteEntityLifecycle` fora de `event-engine.ts` + `business-logic.functions.ts`.
- Iterar `executableRules.rules/forEach/map/filter` para executar regras manualmente.

Auditoria por handler (`src/lib/business-runtime-consumer-audit.server.ts`):
- Extrai cada `export const NAME = createServerFn(...)` isoladamente.
- Códigos: HANDLER_WITHOUT_RUNTIME, SERVER_FUNCTION_WITHOUT_RUNTIME, SERVER_FUNCTION_WITHOUT_RUNTIME_DECISION, SERVER_FUNCTION_WITHOUT_ADAPTER, HANDLER_DIRECT_DATABASE_BEHAVIOR, HANDLER_BYPASS_RUNTIME, DIRECT_DATABASE_BEHAVIOR, DIRECT_RUNTIME_IMPORT, DIRECT_ADAPTER_INVOCATION, DIRECT_RULE_EXECUTION.
- Handler que muta saas_* precisa de `loadBusinessRuntime()` + decision (`runtime.emit/.evaluate/...` ou executor `runtime<Name>(runtime, ...)`) + adapter (`runtimeExecuteEntityLifecycle` ou executor equivalente).

Factory bootstrap: `loadBusinessRuntime({ projectId, supabase, bootstrap: true })` retorna runtime `__legacy: true` (interno da Factory) apenas para operações de plataforma (sync de defs, KPIs, imagem). Nunca usar em CRUD de negócio.

Integração:
- Pipeline SaaS (`saas-pipeline.server.ts`): agente `business_runtime_consumers` bloqueante com `BUSINESS_RUNTIME_CONSUMER_VIOLATION`.
- Orquestrador (`nexora-orchestrator.server.ts`): check `business_runtime_consumers` obrigatório para `production_ready`.

Testes: `src/lib/__tests__/business-runtime-consumers-b4.test.ts`, `business-runtime-consumers-b4-1.test.ts`.
