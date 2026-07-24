---
name: State Mutation Authority (Bloco B3)
description: Toda mudança de estado do SaaS gerado nasce em ExecutableRule e é materializada exclusivamente pelo Adapter via RuntimeDecision.stateChanges.
type: feature
---
- CRUD (`saveRecord`) NÃO envia `status`. INSERT confia no default do banco; UPDATE não toca em `status`.
- Autoridade única de estado: `BusinessRuntime` → `RuntimeDecision.stateChanges` (com `recordId`, `field`, `previousValue`, `nextValue`, `ruleId`, `executionId`, `justification`, `timestamp`).
- Único aplicador físico: `src/lib/business-logic/event-engine.ts` (Adapter). Nenhum outro arquivo pode escrever `status` em `saas_records`.
- Gate (`business-runtime-authority-gate.server.ts`) bloqueia:
  - `DIRECT_STATE_MUTATION` (`status = "..."`)
  - `OBJECT_LITERAL_STATE_MUTATION` (`status: "..."` em payloads)
  - `STATE_TRANSITION_OUTSIDE_RUNTIME` (`.approve()`, `.cancel()`, etc.)
- Infra da plataforma Nexora fica em `PLATFORM_INFRA_WHITELIST`; adapter fica isento das checagens 1/2 mas é auditado por `ADAPTER_*`.
