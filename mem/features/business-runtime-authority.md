---
name: Business Runtime Authority
description: Bloco 4 — Business Runtime Engine é a única autoridade a decidir comportamento; qualquer bypass é bloqueante.
type: feature
---
Fluxo obrigatório:
Master Document → Business Rules → ExecutableRule[] → projectBusinessRulesFromExecutable() → **Business Runtime Engine** (`src/lib/business-runtime-engine.server.ts`) → consumidores.

Consumidores NUNCA podem:
- validar regras de negócio;
- alterar estados diretamente (`status = "active"`);
- emitir eventos (`emitBusinessEvent`, `dispatchBusiness`, `triggerAutomation`);
- executar automações (`runAutomation` fora do runtime);
- conceder/negar permissões (checagem hardcoded de role);
- executar transições ou decidir comportamento.

Toda decisão passa por `createBusinessRuntime(spec)` (`evaluate`, `canPerform`, `transitionState`, `emit`, `runAutomation`).

Gate estrutural: `business-runtime-authority-gate.server.ts` varre `src/**/*.{ts,tsx}` via `import.meta.glob(..., { query: "?raw", eager: true })` e bloqueia entrega (BLOCK_DELIVERY) com códigos: RAW_BUSINESS_MANIFEST_USAGE, DIRECT_STATE_MUTATION, DIRECT_EVENT_EMISSION, AUTOMATION_OUTSIDE_RUNTIME, PERMISSION_OUTSIDE_RUNTIME, VALIDATION_OUTSIDE_RUNTIME, BUSINESS_LOGIC_OUTSIDE_RUNTIME, CONTROLLER_WITH_BUSINESS_LOGIC, RUNTIME_BYPASS_DETECTED, LEGACY_DISPATCH_BUSINESS_EVENT, ADAPTER_INVOKED_OUTSIDE_RUNTIME.

Bloco 5 (Consumer Migration): `dispatchBusinessEvent` foi eliminado. O único adaptador de ciclo de vida de entidades é `runtimeExecuteEntityLifecycle(runtime, input)` em `src/lib/business-logic/event-engine.ts`; só pode ser invocado por `src/lib/business-logic.functions.ts` (host CRUD universal). O adaptador exige `BusinessRuntime`, consulta `runtime.emit(event, ctx)` para autorização + trace, materializa side-effects declarados em `saas_entity_defs.automations` (projeção persistida de ExecutableRules para CRUD) e grava trilha em `saas_events` com `__runtime.trace` + `signature`. Qualquer novo consumidor de comportamento (webhook, worker, server fn, hook) DEVE instanciar `createBusinessRuntime(spec)` e chamar `runtime.evaluate/canPerform/transitionState/emit/runAutomation` — nunca lógica local.

Whitelist curta e centralizada no gate — apenas materializadores (pipeline, projeções, engines de construção, orchestrator) + o par host/adaptador do ciclo de vida. Nenhum handler/hook/route pode estar na whitelist.

Integrado ao pipeline (`saas-pipeline.server.ts` agente `business_runtime_authority`), ao Master Compliance (`nexora-orchestrator.server.ts`) e à regeneração (`living-project-engine.server.ts`).
