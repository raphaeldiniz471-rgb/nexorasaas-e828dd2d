---
name: Business Runtime Authority
description: Bloco B2 — Business Runtime é autoridade absoluta de decisão; Adapter é executor puro; banco nunca decide comportamento.
type: feature
---
Fluxo obrigatório (nenhum caminho paralelo):
Master Document → Business Rules → ExecutableRule[] → Projection → **Business Runtime** → **RuntimeDecision** → Adapter → Runtime do SaaS.

Consumidores NUNCA podem:
- validar regras;
- alterar estados diretamente;
- emitir eventos (`emitBusinessEvent`, `dispatchBusiness`, `triggerAutomation`, `dispatchBusinessEvent`);
- executar automações fora do runtime;
- conceder permissões via checagem hardcoded de role;
- ler `saas_entity_defs.automations` para decidir comportamento;
- criar side-effects, transições, rollback ou compensações fora da `RuntimeDecision`.

Toda decisão passa por `createBusinessRuntime(spec)` acessado exclusivamente via `loadBusinessRuntime` (`src/lib/business-runtime-factory.server.ts`), que:
1. carrega `spec.executableRules` do projeto;
2. carrega `saas_entity_defs` e sintetiza ExecutableRule[] adicionais (`origin: "entity_automation"`) carregando `sideEffects[]` já materializados;
3. mescla com as regras do Master Document e devolve `BusinessRuntime` autoritativo.

`RuntimeDecision` (Bloco B2) transporta explicitamente `actions`, `transitions`, `emitted`, `automations`, `rollbackChain`, `sideEffects`, `compensationChain`, `stateChanges`, `validations`, `permissions`, `trace`/`executionTrace`. Cada `RuntimeSideEffectExecution` carrega `ruleId`, `executionId`, `justification`, `sourceModule`, `sourceFeature`, `projectionSignature` — rastreabilidade impossível de perder.

Adapter (`src/lib/business-logic/event-engine.ts`) é EXECUTOR PURO:
- só chama `runtime.emit(canonical, ctx)` → recebe `RuntimeDecision`;
- materializa exclusivamente `decision.sideEffects` (record_finance / adjust_stock / append_history / refresh_kpi / generate_image / notify / webhook / queue);
- persiste `saas_events` com `__runtime.trace` + `stateChanges` + `validations` + `permissions` + `compensationChain`;
- NÃO lê `saas_entity_defs`, NÃO interpreta automations, NÃO decide nada.

Gates estruturais (BLOCK_DELIVERY):
- `business-runtime-authority-gate.server.ts` — códigos: RAW_BUSINESS_MANIFEST_USAGE, DIRECT_STATE_MUTATION, DIRECT_EVENT_EMISSION, AUTOMATION_OUTSIDE_RUNTIME, PERMISSION_OUTSIDE_RUNTIME, VALIDATION_OUTSIDE_RUNTIME, BUSINESS_LOGIC_OUTSIDE_RUNTIME, CONTROLLER_WITH_BUSINESS_LOGIC, RUNTIME_BYPASS_DETECTED, LEGACY_DISPATCH_BUSINESS_EVENT, ADAPTER_INVOKED_OUTSIDE_RUNTIME, **ADAPTER_READS_MANIFEST**, **ADAPTER_DECISION_LOGIC**, **SIDE_EFFECT_OUTSIDE_RUNTIME**.
- `business-runtime-factory-gate.server.ts` — bloqueia `createBusinessRuntime({})`, fallback `?? {}`, uso de `runtime:empty`, `__legacy: true` fora da factory, consumidor sem `loadBusinessRuntime`.

Whitelists mantidas curtas e centralizadas:
- `SIDE_EFFECT_WHITELIST`: execution-engine (tipos), engine (agregação), factory (síntese), business-logic/engine.ts (projeção persistida), event-engine.ts (execução), o próprio gate.
- `ADAPTER_CALLER_WHITELIST`: apenas event-engine.ts, business-logic.functions.ts e o gate.
- `PLATFORM_INFRA_WHITELIST`: infra da própria Nexora (billing, filas do cérebro, webhooks de plataforma).

Living Project Engine: ao regenerar reconstrói Runtime + RuntimeDecision + Side Effects — nunca reutiliza side-effects antigos.
Pipeline: `saas-pipeline.server.ts` roda `business_runtime_authority` + `business_runtime_factory` como agentes bloqueantes; Master Compliance depende de ambos para aprovar `production_ready`.
