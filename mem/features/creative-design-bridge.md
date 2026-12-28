---
name: Creative Design Bridge
description: Ponte que materializa o Creative Blueprint congelado em blueprint.design (tokens reais do renderer) + catálogo criativo oficial e anti-colisão
type: feature
---
- `src/lib/creative-design-bridge.ts`: `creativeDesignTokens(bp)` e `applyCreativeDesign(current, bp)`. O UI Composer grava `blueprint.design` a partir do Creative Blueprint congelado (cores derivadas por HSL da paleta, radius, grid, motion, type scale, dark mode, imagery, iconografia, CTA, hero, cards, identidades de dashboard/landing/crud/nav). Nunca sobrescreve chaves em `_customized` nem quando `userLocked`.
- Catálogo criativo oficial vive SÓ em `src/lib/design-architecture-engine.ts`: `PALETTE_NAMES` (24), `PRIMARY_COLORS` (24), `TYPE_PAIRS` (18), `COMPONENT_FAMILIES` (6), `ICON_SETS`, `creativePalette()`, `creativeTypography()`, `pickCreative()`. Nenhum outro motor pode declarar hex ou nome de fonte — `frontend-engine.server.ts` consome daqui.
- `runCreativeBrain()` faz anti-colisão determinística: até 12 sais (`variant::vN`) até similaridade contra a memória do nicho ≤ 0.6. Componentes do blueprint incluem slots de arquitetura (`Hero_*`, `Nav_*`, `Card_*`...).
- Determinismo: sem `Math.random`/`Date.now` no composer, no master-compliance e no renderer.
- Master Compliance é fail-closed: exceção ou audit não executado com Documento Mestre presente ⇒ `BLOCK_DELIVERY` / `MASTER_COMPLIANCE_FAILED`.
- Auditoria: `bun .audit-creative/run-creative-audit.ts 100` → APROVADO (1000 amostras, sim intra-nicho máx ~0.61, média 0.32; premium 9.7/10; drift 0; AI look 0; creative audit 90.3/100).
