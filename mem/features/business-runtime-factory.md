---
name: Business Runtime Factory
description: Bloco 6 (B1 fechado) — Runtime SEMPRE nasce da Factory carregado com ExecutableRule[] reais; runtime vazio é impossível
type: feature
---
Autoridade única: `loadBusinessRuntime({ projectId, supabase })` / `buildRuntimeFromSpecInMemory(projectId, spec, { legacyAuthorized })` em `src/lib/business-runtime-factory.server.ts`.

Validações estruturais (lançam `BusinessRuntimeFactoryError`):
- PROJECT_NOT_FOUND, SPEC_MISSING, EXECUTABLE_RULES_MISSING, EXECUTABLE_RULES_EMPTY, PROJECTION_MISSING, SIGNATURE_MISMATCH, SOURCE_INVALID, LEGACY_NOT_AUTHORIZED.

Modos:
- `executable_rules` — projeto moderno: exige `executableRules.rules.length > 0`, `executionSignature`, `projectionSignature`, `projection.__executionSignature === executableRules.signature`, `businessRulesSource === "executable_rules"`.
- `legacy` — só quando `ai_builder_projects.legacy_runtime = true` E `spec.businessRulesSource === "legacy"` E `spec.__legacy === true`. Nunca inferido a partir de spec nulo.

Engine (`createBusinessRuntime`) lança `EmptyRuntimeForbidden` quando não há regras e `__legacy !== true`. Signature `runtime:empty` foi eliminada (agora `runtime:legacy` no modo autorizado).

Gate `business-runtime-factory-gate.server.ts` bloqueia:
- DIRECT_RUNTIME_CONSTRUCTION — createBusinessRuntime fora da whitelist.
- EMPTY_RUNTIME_INSTANTIATION — literal `createBusinessRuntime({})`.
- EMPTY_FALLBACK_COALESCE — `createBusinessRuntime(spec ?? {})` / `|| {}`.
- RUNTIME_EMPTY_SIGNATURE — referência literal a `"runtime:empty"`.
- UNAUTHORIZED_LEGACY_FLAG — `__legacy: true` fora da factory/engine.
- CONSUMER_MISSING_FACTORY — consumidor CRUD sem `loadBusinessRuntime()`.

Pipeline (`saas-pipeline.server.ts`) usa `buildRuntimeFromSpecInMemory` — nunca `createBusinessRuntime` direto. Só materializa quando há rules OU legacy explícito.

Regressão coberta por `src/lib/__tests__/business-runtime-factory-b1.test.ts` (7 testes bloqueantes).

