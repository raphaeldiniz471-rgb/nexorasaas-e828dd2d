---
name: API Route Runtime Authority (Bloco B6.4)
description: Toda API route/worker/webhook que mutar saas_* deve passar por loadBusinessRuntime + executeRuntimeDecision; plataforma Nexora é isenta via allowlist explícita.
type: feature
---
Gate `src/lib/api-route-runtime-authority-gate.server.ts` varre `src/routes/api/**` + workers (`*worker|cron|queue|-tick|-reaper|-job.ts`) e reporta:
- `API_ROUTE_SAAS_MUTATION_WITHOUT_RUNTIME` — mutação em `saas_records|saas_events|saas_entity_defs|saas_kpi_snapshots` sem `loadBusinessRuntime()`.
- `API_ROUTE_MISSING_EXECUTE_RUNTIME_DECISION` — carrega runtime mas não chama `executeRuntimeDecision()` / `runtimeExecuteEntityLifecycle()`.
- `WEBHOOK_DECIDES_SAAS_BEHAVIOR` — webhook de plataforma tocando tabelas SaaS (proibido — webhook só entrega dados).
- `WORKER_JOB_MUTATION_WITHOUT_RUNTIME` — worker/cron/queue mutando SaaS fora do Runtime.

Allowlist (`PLATFORM_ROUTE_WHITELIST`) mantém curta e explícita: billing próprio (mp/stripe/etc), hooks internos do cérebro, oauth, preview, site-image, site-leads, system-bundle, calendar, v1, assistant-chat — todos infra Nexora, nunca SaaS gerado. Se qualquer rota dessa lista tocar tabelas `saas_*` é violação estrutural.

Pipeline: `saas-pipeline.server.ts` roda `api_route_runtime_authority` como bloqueante (`API_ROUTE_RUNTIME_AUTHORITY_VIOLATION`). Orquestrador inclui em `production_ready`.
