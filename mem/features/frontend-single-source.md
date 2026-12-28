---
name: Frontend Single Source (Bloco 2)
description: FrontendManifest é a única fonte oficial de páginas/menus/widgets/layout. UI Composer só materializa. Renderer só interpreta.
type: feature
---

**Regra permanente (Bloco 2 — Frontend Single Source Architecture):**

Fluxo oficial e imutável:
```
Master Document → Feature Engine → Executable Rules
                                 → Frontend Engine → FrontendManifest
                                 → UI Composer (materializa)
                                 → Renderer (interpreta)
```

- Nenhum componente inventa páginas/menus/dashboards fora do manifest.
- UI Composer materializa `spec.frontend` em `spec.blueprint.pages` e `spec.navigation`; camadas MARKETING/AUTH continuam como responsabilidade do composer (obrigatoriedade R24), mas TODA rota de PRODUCT deve existir no manifest.
- `spec.frontendSource = 'manifest' | 'legacy'` marca o modo. Projetos com `spec.frontend` presente = `manifest` (gate ativo). Sem manifest = `legacy` (composer sintetiza).
- Gate obrigatório: `assertFrontendSingleSource(spec, stage)` bloqueia entrega/regeneração quando rotas do manifest não estão materializadas ou o modo diverge.
- Rastreabilidade: páginas materializadas do manifest carregam `meta.trace` (`sourceModule`, `sourceFeature`, `origin`, `justification`).
- Renderer nunca faz `switch(category|niche)` para inventar UI — só mapeia `section.kind → componente`.

Arquivos oficiais:
- `src/lib/frontend-single-source-gate.server.ts` — gate + `FrontendSingleSourceViolation`.
- `src/lib/frontend-source-audit.server.ts` — auditoria READ-ONLY (classifica cada página como OFFICIAL_MANIFEST/ROLE_EXPERIENCE/COMPOSER_LEGACY/PARALLEL/MARKETING_AUTH).
- `src/lib/frontend-engine.server.ts` — única origem legítima de `FrontendManifest`.
- `src/lib/ui-composer.server.ts` — materializador (sem invenção quando manifest presente).

Violações típicas bloqueadas:
- Menu/página hardcoded por categoria.
- Widget de dashboard fora do FrontendManifest.
- `spec.frontendSource='legacy'` com manifest presente.
- Rota do manifest sem página correspondente no blueprint.
