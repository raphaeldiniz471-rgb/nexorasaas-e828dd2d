---
name: Business Runtime Trace Authority (Bloco B5)
description: Toda execução do Runtime produz trilha completa persistida — runtimeId + trace + emittedEvents + automationRuns + sideEffects + stateChanges.
type: feature
---
Fluxo obrigatório: Request → `loadBusinessRuntime` → `runtime.evaluate/emit` → `RuntimeDecision` (com trilha completa) → Adapter (`event-engine.ts`) → `saas_events.payload.__runtime`. Nenhuma execução pode ocorrer sem trace.

`RuntimeDecision` transporta: `runtimeId`, `runtimeSignature`, `timestamp`, `trace[]`, `emittedEvents[]` (executionId, eventId, ruleId, originatingRule, timestamp), `automationRuns[]` (executionId, automationId, label, ruleId, startedAt, result), `sideEffects[]` (sideEffectId, adapter, persisted, effectType, timestamp, originatingRuleId), `stateChanges[]` (originatingRule, previousValue, nextValue, justification, timestamp), `validations[]`, `permissions[]`, `compensationChain[]`.

`RuntimeTrace` obrigatório: `executionId`, `runtimeId`, `ruleId`, `sourceExecutableRule`, `sourceBusinessRule`, `sourceModule`, `sourceFeature`, `sourceEvent`, `origin`, `justification`, `projectionSignature`, `executionSignature`, `timestamp`, `action`, `decision`, `executionResult`.

Adapter (`src/lib/business-logic/event-engine.ts`):
- Marca `eff.persisted = true` após materialização física de cada side-effect.
- Persiste payload `__runtime` completo em `saas_events`: `runtimeId`, `runtimeSignature`, `signature`, `timestamp`, `effect`, `trace`, `stateChanges`, `sideEffects`, `emittedEvents`, `automationRuns`, `validations`, `permissions`, `compensationChain`.
- Só o adapter (whitelist) pode inserir em `saas_events`; qualquer outro insert sem `__runtime` é BLOCK_DELIVERY.

Gate `business-runtime-trace-gate.server.ts` (bloqueante — B5):
- `ADAPTER_TRACE_INCOMPLETE` — adapter não persiste algum de runtimeId/trace/stateChanges/sideEffects/emittedEvents/automationRuns.
- `RUNTIME_DECISION_TRACE_MISSING` — tipo `RuntimeDecision` sem os campos obrigatórios.
- `RUNTIME_TRACE_TYPE_INCOMPLETE` — tipo `RuntimeTrace` sem campos obrigatórios.
- `SAAS_EVENTS_INSERT_WITHOUT_TRACE` — insert em `saas_events` fora do adapter sem `__runtime`.
- `HARDCODED_EMPTY_TRACE` — literal `trace: []` fora dos módulos base (engine/adapter/gate/execution/projections).

Pipeline: `saas-pipeline.server.ts` roda `business_runtime_trace` como agente bloqueante (após `business_runtime_consumers`). `nexora-orchestrator.server.ts` inclui `business_runtime_trace` em `MasterCompliance` e `production_ready` depende dele.

Regressão coberta por `src/lib/__tests__/business-runtime-trace-b5.test.ts` (Decision enriquecida + eventos/automações estruturados + side-effects rastreáveis + gate sem regressão).
