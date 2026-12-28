---
name: Section Layout Director
description: Geometria variável por papel de seção (grid/list/steps/bento/editorial), ritmo vertical e contrato estrutural dinâmico no pipeline de sites
type: feature
---
Módulo: `src/lib/website-section-layouts.server.ts` (`LayoutRhythm`, `renderLayout`, `SECTION_LAYOUT_CSS`, `LAYOUT_FAMILY`).

- Cada papel (services, benefits, process, pricing, team, location, contact) tem CANDIDATOS de geometria; a escolha é determinística por `brand|niche|tokens.fingerprint` + posição — **nunca aleatória**.
- Prioridade editorial obrigatória: texto à esquerda/imagem à direita, imagem à esquerda/texto à direita e pausa central; variações entram somente quando o papel semântico pede grid, etapas, estatísticas, depoimentos, galeria, FAQ ou CTA.
- Ritmo vertical: duas seções consecutivas nunca usam a mesma família de layout (`grid`/`list`/`steps`/`bento`/`editorial`) e nenhuma composição pode repetir três vezes seguidas.
- O orçamento editorial é proporcional ao conteúdo e possui teto absoluto de 5 imagens principais por site; nunca preenche o teto sem necessidade.
- Serviços com preço não podem gerar uma segunda área de valores duplicada; listas longas viram linhas compactas. FAQ deve ser retângulo expansível com `details/summary`.
- Consumido em `website-semantic-fallback.server.ts` via `blocks(ctx, kind, position, items)`; `SiteContext.rhythm` guarda uma instância por página.
- `ai-builder.functions.ts`: `contractForPage` agora recebe blueprint dinâmico (`visualPlan.architecture.sections`) quando há ≥5 papéis — a lista fixa `CONTENT_FLOW.home` deixou de ser autoridade em runtime.
- Anti-repetição: `loadPriorFingerprints` é chamado com o nicho E globalmente; os priors são mesclados sem duplicar hash.

Testes: `src/lib/__tests__/section-layout-director.test.ts`.
