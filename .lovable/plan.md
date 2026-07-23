# Bloco 2 — Frontend Single Source Architecture

## Meta
`FrontendManifest` passa a ser a **única** origem de páginas, menus, layouts, dashboards, navegação e widgets. UI Composer materializa. Renderer interpreta. Nenhum outro caminho aceito quando existe manifest válido.

Fluxo oficial (imutável):
```text
Master Doc → Feature Engine → Executable Rules → Frontend Engine → FrontendManifest → UI Composer (materializa) → Renderer (interpreta)
```

## Etapa 1 — Auditoria READ-ONLY
Novo arquivo `src/lib/frontend-source-audit.server.ts`:
- Varre ocorrências de `pages.push`, `sections.push`, `widgets.push`, `switch(category|niche)`, `EXPECTED_TABS`, `DEFAULT_MENU`, sidebars/menus hardcoded.
- Classifica: OFICIAL (frontend-engine, role-experience) | LEGACY (system-spec-local) | PARALELA (ui-composer inventando) | TEMPLATE | HARDCODE.
- Emite relatório inicial no console do pipeline (uma vez, dev-only).

## Etapa 2 — Rastreabilidade no FrontendManifest
`frontend-engine.server.ts`:
- Cada `page`/`widget`/`nav item` recebe `trace`: `{ executionId?, sourceExecutableRule?, sourceBusinessRule?, sourceModule?, sourceFeature?, origin: 'executable_rules'|'master_document'|'legacy', justification?, signature? }`.
- Reutiliza `WidgetTrace` e `ManifestTraceIndex` já criados no Bloco 1.
- Assina o manifest inteiro: `manifest.__signature`.

## Etapa 3 — UI Composer degradado a materializador
`src/lib/ui-composer.server.ts` reescrito em modo "manifest-first":
- Se `spec.frontend?.manifest` presente e válido → **apenas** copia `pages/nav/dashboards` do manifest para `spec.blueprint.pages`/`spec.navigation`/`spec.modules`, preservando trace.
- **Zero `pages.push` / `sections.push` / `widgets.push` inventados** neste modo.
- Modo LEGACY (sem manifest) preserva comportamento atual, marcado `origin='legacy'` e um warning único.
- Auth pages, dashboard, marketing 3-layers passam a ser produzidos pelo Frontend Engine — não pelo composer.

## Etapa 4 — Frontend Engine assume 3-Layers (Marketing + Auth + Product)
`frontend-engine.server.ts`:
- Materializa MARKETING (`/`, `/planos`), AUTH (`/login`, `/signup`, `/recuperar-senha`), PRODUCT (`/dashboard`, módulos) diretamente no manifest.
- Consome `dashboardIntelligence` e `roleExperience` já existentes para gerar widgets.
- Testes atuais (`ui-composer-*`) continuam válidos porque o composer apenas espelha.

## Etapa 5 — Renderer estrito
`src/components/ai-builder/system-render-engine.tsx`:
- Auditoria READ-ONLY para remover qualquer `switch(category)`/`switch(niche)`/fallback template.
- Toda inferência visual removida; renderer apenas mapeia `section.kind → componente`.
- Se manifest ausente, exibe `EmptyManifestState` (não inventa UI).

## Etapa 6 — Menus e Navegação
Toda `sidebar/topbar/breadcrumb` deriva de `manifest.navigation`. Remover `applyNavigationFromManifest` fallback que hoje ainda enxerta itens quando manifest incompleto — passa a falhar via gate.

## Etapa 7 — Gate obrigatório
Novo `src/lib/frontend-single-source-gate.server.ts` com:
- `auditFrontendSingleSource(spec)` → detecta:
  - páginas sem `trace` quando `manifest` existe;
  - páginas em `spec.blueprint.pages` sem correspondente no `manifest.pages`;
  - widgets/dashboards sem `sourceExecutableRule`;
  - `spec.navigation` divergente de `manifest.navigation`;
  - módulos com widgets fora do manifest.
- `assertFrontendSingleSource(spec, stage)` lança `FrontendSingleSourceViolation` (mesmo padrão do Bloco 1).
- Integração:
  - `saas-pipeline.server.ts`: chama antes de `enterprise_quality` e no final.
  - `living-project-engine.server.ts`: chama após regeneração parcial.
  - `enterprise-quality-engine.server.ts`: incorpora no relatório de qualidade (severidade `BLOCK_DELIVERY`).

## Etapa 8 — Auditoria automática final
Rotina `runFrontendSingleSourceAudit(spec)` executada ao final do pipeline retornando lista `{file, symbol, cause, impact, severity}`. Persistida em `pipeline-monitor` para dashboard admin.

## Etapa 9 — Compatibilidade LEGACY
- Flag `spec.frontendSource = 'manifest' | 'legacy'`.
- Projetos sem `executableRules` continuam em `legacy` (composer atual, sem gate).
- Projetos novos: sempre `manifest`; gate ativo.

## Detalhes técnicos

Arquivos novos:
- `src/lib/frontend-source-audit.server.ts` (varredura estática de padrões proibidos, ~120 linhas).
- `src/lib/frontend-single-source-gate.server.ts` (gate + violation error, ~140 linhas).

Arquivos alterados:
- `src/lib/frontend-engine.server.ts` — adiciona trace + assume 3-layers/auth/dashboard.
- `src/lib/ui-composer.server.ts` — refator para materializador (branch manifest-first no topo, LEGACY preservado).
- `src/lib/saas-pipeline.server.ts` — gate por-agente antes do enterprise_quality.
- `src/lib/living-project-engine.server.ts` — gate na regeneração.
- `src/lib/enterprise-quality-engine.server.ts` — incorpora gate no report.
- `src/components/ai-builder/system-render-engine.tsx` — remove switches/fallbacks visuais; interpreta manifest.
- `mem/features/frontend-single-source.md` — regra permanente.

Testes:
- Ajustar `ui-composer-*` para validar que páginas vêm com `trace` e assinatura do manifest.
- Novo `frontend-single-source-gate.test.ts` cobrindo cada violação.

## Risco e escopo
Refator grande (5 arquivos-chave, ~5k linhas, +2 novos). Alto risco de regressão visual. Testes existentes rodam ao final. Modo LEGACY protege projetos antigos.

## Fora de escopo
- Redesign visual.
- Migração de dados.
- Blocos 3+ (Database/Runtime/etc).

---
**Aprovar para eu executar o Bloco 2 completo em uma sequência de edits?**
