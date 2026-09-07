---
name: Section Layout Director
description: Geometria variável por papel de seção (grid/list/steps/bento/editorial), ritmo vertical e contrato estrutural dinâmico no pipeline de sites
type: feature
---
Módulo: `src/lib/website-section-layouts.server.ts` (`LayoutRhythm`, `renderLayout`, `SECTION_LAYOUT_CSS`, `LAYOUT_FAMILY`).

- Cada papel (services, benefits, process, pricing, team, location, contact) tem CANDIDATOS de geometria; a escolha é determinística por `brand|niche|tokens.fingerprint` + posição — **nunca aleatória**.
- Ritmo vertical: duas seções consecutivas nunca usam a mesma família de layout (`grid`/`list`/`steps`/`bento`/`editorial`).
- Consumido em `website-semantic-fallback.server.ts` via `blocks(ctx, kind, position, items)`; `SiteContext.rhythm` guarda uma instância por página.
- `ai-builder.functions.ts`: `contractForPage` agora recebe blueprint dinâmico (`visualPlan.architecture.sections`) quando há ≥5 papéis — a lista fixa `CONTENT_FLOW.home` deixou de ser autoridade em runtime.
- Anti-repetição: `loadPriorFingerprints` é chamado com o nicho E globalmente; os priors são mesclados sem duplicar hash.

Testes: `src/lib/__tests__/section-layout-director.test.ts`.
