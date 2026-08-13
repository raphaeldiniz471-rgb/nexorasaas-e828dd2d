# Plan: Chat Edit Engine Evolution (Nexora)

Este plano detalha a implementação do **Chat Edit Engine** na arquitetura Nexora, transformando o chat em um editor profissional capaz de realizar alterações precisas, persistentes e auditáveis.

## User Review Required

> [!IMPORTANT]
> A implementação será integrada diretamente ao `src/lib/edit-orchestrator-brain.functions.ts` e ao motor de persistência. Alterações estruturais (adicionar/remover páginas/seções) continuarão respeitando o bloqueio de arquitetura para evitar inconsistências com o Documento Mestre, a menos que explicitamente solicitado via evolução de versão.

## Proposed Changes

### 1. Refatoração do `EditOrchestratorBrain`
- Evoluir o `PlanAction` para suportar o novo contrato de operações (UPDATE_TEXT, UPDATE_STYLE, etc.).
- Implementar o `IntentParser` e `TargetResolver` com maior precisão semântica (breadcrumbs, context window).
- Fortalecer a heurística determinística para operações comuns (cores, textos).

### 2. Implementação do `Edit Patch Engine`
- Criar mecanismos de merge atômico para JSONB (styles e content).
- Garantir que `UPDATE_STYLE` não altere o `content` e vice-versa.
- Implementar validação de "Unintended Side Effects" (Before/After comparison).

### 3. Persistência e Rollback
- Integrar operações com transações (quando possível via Supabase/RLS).
- Implementar histórico de edições com suporte a `UNDO` / `REDO` lógico via `audit_logs`.
- Garantir invalidação de cache do `BusinessRuntime` após alterações de design.

### 4. Ciclo de Validação (Runtime & Scope)
- Validação pós-materialização para garantir que o projeto continua funcional.
- Verificação de persistência real (Verify-after-Write).

## Technical Details

### Contrato de Operações
```typescript
type EditOperation = 
  | "UPDATE_TEXT" 
  | "UPDATE_STYLE"
  | "UPDATE_IMAGE"
  | "MOVE_SECTION"
  | "UPDATE_DESIGN"
  | "UNDO" | "REDO";
```

### Fluxo de Target Resolution
Utilização de `componentId` (quando fornecido pelo frontend) ou busca semântica recursiva baseada no `LandingPlan`.

### Segurança
Todas as operações passarão pelo middleware `requireSupabaseAuth` e validação de ownership manual no handler.

## Conformance & Quality Gates
- Respeito ao `LINK_INTENT_CONTRACT`.
- Bloqueio de `ARCHITECTURE_EDIT` para modificações que exijam re-materialização.
- Zero alucinação de URLs.
