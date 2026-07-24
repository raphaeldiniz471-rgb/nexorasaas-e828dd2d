## Bloco 4 — Business Runtime Engine (Autoridade Absoluta)

Objetivo: transformar o Business Runtime Engine na **única superfície executiva** capaz de validar regras, alterar estados, emitir eventos, executar automações, conceder permissões e decidir comportamento. Todos os consumidores passam a invocá-lo; qualquer bypass é bloqueante.

### 1. Criar `src/lib/business-runtime-engine.server.ts`
API única e determinística sobre `ExecutableRule[]`:
- `evaluate(event, ctx)` → decisão (`allow|deny`), transições, ações, eventos derivados, permissões, trace.
- `canPerform(action, ctx)` — permissão.
- `transitionState(entity, from, to, ctx)` — validação + rollback.
- `emit(event, payload, ctx)` — pipeline de automações.
- `runAutomation(id, ctx)`.
- Toda saída carrega `RuntimeTrace { executionId, sourceExecutableRule, projectionSignature }`.
- Fonte de leitura: exclusivamente `spec.businessRules` (projeção) + `__traceIndex`. Nunca `businessRulesRaw`.

### 2. Migrar consumidores existentes
Substituir qualquer decisão local pelas chamadas do Runtime nos módulos que hoje leem manifesto/projeção para decidir:
- `dashboard-intelligence.server.ts` → widgets/alertas resolvidos via `runtime.evaluate` (não interpretar regras próprias).
- `database-engine.server.ts` → validação de transições/estados via `runtime.transitionState` para gerar constraints; sem `switch` sobre tipos de regra.
- `role-experience-engine.server.ts` → permissões via `runtime.canPerform`.
- `living-project-engine.server.ts` → automações regeneradas via `runtime.runAutomation`.
- `frontend-engine.server.ts` (se decidir visibilidade) → `runtime.canPerform`.
- `role-route-guard.ts` → delega a `runtime.canPerform`.
- Qualquer hook/handler/API em `src/routes/api/...` que decida negócio.

### 3. Gate estrutural `src/lib/business-runtime-authority-gate.server.ts`
Códigos bloqueantes (BLOCK_DELIVERY):
- `BUSINESS_LOGIC_OUTSIDE_RUNTIME`
- `RAW_BUSINESS_MANIFEST_USAGE`
- `DIRECT_STATE_MUTATION`
- `DIRECT_EVENT_EMISSION`
- `AUTOMATION_OUTSIDE_RUNTIME`
- `PERMISSION_OUTSIDE_RUNTIME`
- `VALIDATION_OUTSIDE_RUNTIME`
- `CONTROLLER_WITH_BUSINESS_LOGIC`
- `RUNTIME_BYPASS_DETECTED`

Implementação: varredura AST/regex sobre `src/` (excluindo o próprio Runtime, projeções, gates, engines de construção que apenas *materializam* schema/projeção). Regras:
- Proibir imports de `businessRulesRaw` fora de: `saas-pipeline`, `living-project-engine`, `business-rule-execution-engine`, `executable-rule-projections`.
- Proibir leitura de `spec.businessRules.*` em consumidores marcados fora do Runtime.
- Detectar `if/switch` sobre enums de negócio conhecidos (`status`, `state`, `role`, nomes de eventos declarados) fora do Runtime.
- Detectar emissão direta de eventos (`emit(`, `dispatch(`) fora do Runtime.

### 4. Integração ao pipeline
- `saas-pipeline.server.ts`: novo agente `business_runtime_authority` executando o gate após `business_rules_execution`. Falha → `BLOCK_DELIVERY`.
- `nexora-orchestrator.server.ts`: novo check `business_runtime_authority` no Master Compliance.
- `living-project-engine.server.ts`: executar gate na regeneração.

### 5. Memória
- `mem/features/business-runtime-authority.md` — regra permanente.
- Atualizar `mem/index.md`.

### 6. Validação
- `tsgo` clean.
- Auditoria retorna zero findings no repositório atual (ou registra findings existentes como blocking pendentes a corrigir na mesma etapa).

### Detalhes técnicos

- Runtime é **puro** (sem I/O): recebe `spec` e retorna decisões — permite ser chamado tanto em build (pipeline) quanto em runtime (handlers).
- Trace propagado permite dashboards/database rastrearem cada widget/coluna até uma ExecutableRule.
- Whitelist de arquivos com acesso ao raw fica centralizada no gate.

Critério de conclusão: **nenhum caminho de execução consegue produzir comportamento de negócio sem passar pelo Business Runtime Engine** — validado pelo gate estrutural bloqueante no pipeline e no compliance final.
