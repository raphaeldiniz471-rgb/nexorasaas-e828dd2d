# Editor Inteligente Universal — Plano v1

Objetivo: usuário descreve em linguagem natural qualquer alteração no projeto e a Nexora aplica um patch mínimo no `spec` (nunca reconstrói). Visual aplica direto; dados/regras exigem confirmação.

## Arquitetura (3 camadas)

```
User NL prompt
   │
   ▼
[1] EditIntentEngine  →  interpreta e classifica
   │   • target: page / section / component / theme / schema
   │   • op: update | insert | remove | reorder | rename
   │   • scope: visual | structure | data
   │
   ▼
[2] PatchPlanner      →  gera JSON Patch (RFC6902-lite) contra spec atual
   │   • usa spec.blueprint, spec.theme, spec.businessLogic como fonte
   │   • valida caminhos existentes; retorna diff + risco (low/high)
   │
   ▼
[3] PatchApplier      →  aplica no Supabase
       • risco low (visual) → auto-apply + snapshot para undo
       • risco high (dados/schema) → devolve preview e aguarda confirmação
       • schema muda → gera migration incremental (não reset)
```

Reuso máximo: `intent-engine.ts`, `project-pipeline.server.ts`, `business-logic/engine.ts`, `ui-composer.server.ts`, `system-render-engine.tsx`, `pipeline-monitor`. Nada de reescrever pipeline.

## Entregas

### Backend (server functions novos, em `src/lib/editor/`)
1. `edit-intent.ts` — LLM (gemini-3-flash) com schema Zod pequeno: `{ scope, op, targetPath[], payload, rationale, risk }`. Sem bounds em schema.
2. `patch-planner.server.ts` — recebe intent + spec atual; devolve `PatchPlan { ops[], preview, risk, requiresConfirm }`.
3. `patch-applier.server.ts` — aplica ops no `spec` (immer), grava snapshot em `editor_snapshots`, publica novo `builder_versions`. Se `scope=data` → chama `business-logic/engine` para atualizar defs e emite migration diff (fila `pending_schema_changes`).
4. `editor.functions.ts` — `proposeEdit`, `applyEdit`, `confirmEdit`, `undoEdit`, `listSnapshots`. Todas com `requireSupabaseAuth`.

### Banco (1 migration)
- `editor_snapshots (id, project_id, user_id, spec_before jsonb, spec_after jsonb, summary, created_at)` — RLS por `user_id`, GRANTs padrão.
- `editor_pending_edits (id, project_id, user_id, plan jsonb, status, created_at)` — para o fluxo "confirmar dados".

### Frontend
1. Chat AI Builder (`src/routes/_authenticated/ai-builder.tsx`): adicionar modo "edit" automático quando projeto já existe. Toda mensagem vira `proposeEdit`. Visual aplica; dados abrem card de confirmação inline com diff resumido.
2. Painel dedicado `src/routes/_authenticated/editor.$projectId.tsx`: composer + preview lado a lado, histórico de snapshots com undo por linha. Reusa AI Elements já instalados.
3. Componente `EditDiffCard` (novo, único) — mostra alterações e botões Aplicar/Descartar.

## Regras críticas
- Nunca reconstruir spec inteiro. Sempre JSON patch mínimo.
- `scope=visual` = alterações em `spec.theme`, `spec.blueprint.pages[*].sections[*].{title,copy,image,style}` → auto.
- `scope=structure` (add/remove seção/página) = auto, mas com snapshot.
- `scope=data` (tabelas, campos, KPIs, automações, relacionamentos) = requer confirmação; migration gerada só após confirmar.
- Idioma português; respostas curtas; ultra-low-credit respeitado.

## Ordem de implementação (1 turno cada)
1. Migration `editor_snapshots` + `editor_pending_edits`.
2. `edit-intent.ts` + `patch-planner.server.ts` + `patch-applier.server.ts` + `editor.functions.ts`.
3. Integração no chat AI Builder (modo edit).
4. Rota `/editor/$projectId` + `EditDiffCard`.
5. Teste manual: trocar cor, adicionar seção FAQ, adicionar tabela "Clientes" com campo custom.

Confirma para eu começar pela migration?