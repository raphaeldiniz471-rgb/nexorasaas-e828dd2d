---
name: Business Runtime Factory
description: Bloco 6 — Runtime SEMPRE nasce da Factory carregado com ExecutableRule[] reais; createBusinessRuntime({}) é bloqueado
type: feature
---
Autoridade de criação: `loadBusinessRuntime({ projectId, supabase })` em `src/lib/business-runtime-factory.server.ts` é a única superfície permitida para consumidores de CRUD/automação. Lê `ai_builder_projects.spec` (executableRules + businessRules), cacheia por projectId com invalidação por assinatura.

Modos:
- `runtimeSource: "executable_rules"` — spec materializado, `ruleCount > 0`.
- `runtimeSource: "legacy"` — projeto sem spec ainda; permitido apenas em runtime, bloqueado no pipeline via gate.

Pipeline em memória usa `buildRuntimeFromSpecInMemory(projectId, spec)` durante o build (spec não persistido) — também exposto pela factory.

`createBusinessRuntime(...)` do engine é restrito à whitelist: `business-runtime-engine`, `business-runtime-factory`, gates, `saas-pipeline`. Qualquer outro chamador é BLOCK_DELIVERY.

Gate: `src/lib/business-runtime-factory-gate.server.ts` com códigos:
- `DIRECT_RUNTIME_CONSTRUCTION` — createBusinessRuntime fora da whitelist.
- `EMPTY_RUNTIME_INSTANTIATION` — `createBusinessRuntime({})` em qualquer lugar.
- `CONSUMER_MISSING_FACTORY` — consumidor obrigatório (ex.: `business-logic.functions.ts`) sem `loadBusinessRuntime()`.

Integrado ao pipeline (`business_runtime_factory` agent, BLOCK_DELIVERY em falhas) e ao Master Compliance (`nexora-orchestrator.server.ts`, check `business_runtime_factory`, bloqueia `production_ready`).

Consumidores migrados: `saveRecord` e `deleteRecord` em `src/lib/business-logic.functions.ts`.
