# Correção estrutural de layout do AI Builder

## Problemas confirmados no código
- `website-semantic-fallback.server.ts`: alternância por `position % 2` (posição global), inversão via `direction: rtl`, about com `2.7fr / .7fr` e gap 10–16px, containers concorrentes (`.nx-wrap`, `.nx-about-continuation .nx-wrap` 1100px/88vw, `.nx-hero-inner`, `.nx-editorial`).
- `site-responsive-composition.ts`: alternância por `mediaIndex % 2`, `display: contents !important` em `.nx-wrap`/`.hero-grid` disputando com regras de grid, `max-width` com `!important`.

## O que será feito
1. **Módulo único de layout** `src/lib/site-state/layout.ts` (fonte canônica, sem `!important`):
   - Tokens: `--nx-site-container: min(1200px, calc(100vw - 3rem))`, `--nx-site-padding-x`, `--nx-split-gap: clamp(2rem,3.5vw,3.5rem)`, `--nx-section-padding: clamp(4rem,7vw,7rem)` (variantes hero/compacta por tipo), `--nx-content-gap`, `--nx-element-gap`, `--nx-reading-width: 68ch`.
   - `.nx-wrap` canônico; larguras internas só para leitura (`.nx-editorial`, `.nx-hero-inner` centrado).
   - Split: `.nx-split-normal` / `.nx-split-reversed` com `grid-template-areas` ("content media" / "media content"), colunas `minmax(0,1fr) minmax(0,1fr)`, `align-items:center`. Mobile: uma coluna, sempre content → media. DOM sempre content antes de media.
   - Mídia: `width:100%`, `aspect-ratio` por papel (4/3 split, 16/9 hero), `object-fit:cover`, raio do design, `max-width:100%`.
   - Bloco `<style id="nexora-layout">` aplicado de forma idempotente (mesmo padrão do `#nexora-palette`).
2. **Alternância determinística**: `assignSplitOrientation(sections)` com contador apenas de seções split; não-split não alteram a sequência. Orientação gravada na árvore do Site State (`layout.orientation`) para preservar em edições/regenerações; override explícito do usuário prevalece.
3. **Fallback semântico**: remover `position % 2`, `.nx-flip`/rtl, proporção 2.7/.7 e container de about; usar classes/tokens do módulo.
4. **Composição responsiva**: substituir `mediaIndex % 2` pela mesma função; remover `display: contents !important` e `!important` de container — o parent `.nx-wrap > .nx-grid2` controla o grid. Sites legados recebem classes normal/reversed por normalização de HTML.
5. **QA estrutural** em `auditLayoutHtml`: detecta rtl, `display:contents` estrutural, containers concorrentes, proporções extremas, alternância incorreta, ordem DOM media-antes-de-content; corrige automaticamente ao renderizar.

## Testes
- Zigzag: 6 splits consecutivos → normal, reversed, alternando; com seções não-split intercaladas a sequência se mantém.
- Página completa (hero, features, about, testimonials, pricing, CTA, contato): container único, tokens, sem rtl/`!important`/contents.
- Playwright em 360, 430, 768, 1024, 1440, 1920px: sem overflow horizontal, mesmo eixo esquerdo dos blocos (tolerância ±2px), ordem mobile content → media, gap texto/imagem dentro do token.
- Atualizar `responsive-composition.test.ts` e rodar testes existentes de site-state/palette.

## Detalhes técnicos
- Registrar regra em AGENTS.md: layout canônico vive em `site-state/layout.ts`.
- Sem migração de banco (orientação fica no JSONB `site_state` existente).
