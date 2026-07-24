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

Gate estrutural: `business-runtime-authority-gate.server.ts` varre `src/**/*.{ts,tsx}` via `import.meta.glob(..., { query: "?raw", eager: true })` e bloqueia entrega (BLOCK_DELIVERY) com códigos: RAW_BUSINESS_MANIFEST_USAGE, DIRECT_STATE_MUTATION, DIRECT_EVENT_EMISSION, AUTOMATION_OUTSIDE_RUNTIME, PERMISSION_OUTSIDE_RUNTIME, VALIDATION_OUTSIDE_RUNTIME, BUSINESS_LOGIC_OUTSIDE_RUNTIME, CONTROLLER_WITH_BUSINESS_LOGIC, RUNTIME_BYPASS_DETECTED.

Whitelist curta e centralizada no gate — apenas materializadores (pipeline, projeções, engines de construção, orchestrator). Nenhum handler/hook/route pode estar na whitelist.

Integrado ao pipeline (`saas-pipeline.server.ts` agente `business_runtime_authority`), ao Master Compliance (`nexora-orchestrator.server.ts`) e à regeneração (`living-project-engine.server.ts`).
