---
name: SaaS Production Operations (C2)
description: Camada operacional obrigatória dos SaaS gerados — observabilidade por tenant, health check, releases/rollback e gate bloqueante
type: feature
---
# C2 — SaaS Production Operations

Tabelas: `saas_observability_events`, `saas_error_logs`, `saas_health_checks`,
`saas_deployments`, `saas_alert_rules` (todas isoladas por `organization_id`/`tenant_id`).

Motores:
- `src/lib/saas-observability.server.ts` — `captureEvent`, `captureError`, `capturePerformance`, `evaluateAlertRules`. Único caminho de log de erro do Runtime/Adapters (proibido `console.error/warn` nessa superfície).
- `src/lib/saas-health-check.server.ts` — `runSaasHealthCheck()`: banco, tenant provisionado, Runtime com ExecutableRule[] reais, último deploy.
- `src/lib/saas-deployment-engine.server.ts` — `createRelease`, `publishRelease`, `rollbackRelease`, `listReleases` (versionamento + snapshot da spec).
- `src/lib/saas-production-readiness-gate.server.ts` — gate bloqueante (`SAAS_PRODUCTION_READINESS_VIOLATION`), agente `saas_production_readiness` no pipeline/orquestrador.

Runtime: `RuntimeDecision.executionMetrics` (duration, rulesEvaluated, sideEffectsExecuted, rollbackTriggered, success) persistido no rastro `__runtime` de `saas_events`.

Fluxo de entrega: gates aprovados → `createRelease` → `runSaasHealthCheck` → `publishRelease`.
Painel: rota `/operacoes` (`src/routes/_authenticated/operacoes.tsx`).
