---
name: Semantic Codegen V2
description: Compilador semântico do Criador de Projetos — contrato único Preview↔Código, blocos com comportamento real, versionamento atômico.
type: feature
---

# Codegen Semântico V2 (`nexora-semantic-codegen-v2`)

Fonte da verdade ÚNICA para Preview e Código:
`builder_pages` + `page_components` (o que o Chat Edit Engine muta) +
`system_specs.manifest` (entidades, permissões, flows, tokens).
`system_specs.manifest` sozinho NUNCA é fonte do código (gerava drift).

## Módulos
- `src/lib/codegen/semantic-contract.ts` — kinds, papéis (`SemanticRole`), tipos, códigos de erro, naming determinístico. O `system-render-engine` reexporta daqui.
- `src/lib/codegen/semantic-normalizer.ts` — materialização → `SemanticSystem`; resolve slugs duplicados (`clientes`, `clientes-2`), extrai ações/estados/forms/queries/filtros, valida dependências.
- `src/lib/codegen/block-emitters.ts` — UM compilador por papel (table, form, auth, filters, kpi, chart, cards, detail, kanban, calendar, timeline, gallery, activity-feed, settings, content, steps, tabs, map, chat, page-header). Papel sem compilador = `KIND_WITHOUT_COMPILER`.
- `src/lib/codegen/runtime-files.ts` — runtime real: data-client (fetch/queries/mutations/loading/erro/vazio), auth + `useRouteGuard`, permissões, flows, relações, entidades, tema, `package.json`/`tsconfig`/`vite.config`/`index.html`/`main.tsx`.
- `src/lib/codegen/semantic-codegen.ts` — orquestrador + validador (`validateGeneratedFiles`).
- `src/lib/project-codegen.server.ts` — persistência versionada com retry em corrida.

## Invariantes verificados
- Projeto emitido compila com `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` (0 erros).
- Determinismo byte-idêntico; sem paths duplicados; sem `TODO`/placeholder.
- Slug duplicado não perde página.
- 5 builds concorrentes → 5 sucessos com versões distintas.
- Falha nunca gera build "vazia válida": erro explícito com `code` (`NO_MATERIALIZED_PAGES`, `UNKNOWN_SECTION_KIND`, `IMPOSSIBLE_DEPENDENCY`, `CODEGEN_INCOMPLETE`, `CODEGEN_PERSISTENCE_FAILED`…).

Codegen legado (`system-codegen.ts`, serializador de manifest) foi REMOVIDO — não reintroduzir.
