---
name: Visual Sovereignty Engine V6
description: Eliminação de convergência residual — defaults semânticos, sombra/sangria como tokens, gate bloqueante com reparo e renderer React orientado a tokens
type: feature
---
Cadeia (única, sem segundo motor): PROMPT → `extractVisualConstraints` → `interpretPrompt` →
Creative Director (defaults semânticos) → Canonical Visual Plan → `buildProjectDesignTokens` →
CONSTRAINT RESOLVER → Architecture Director (guarda de abertura) → Renderer/Fallback →
FIDELITY GATE BLOQUEANTE → `repairVisualViolations`.

Novidades V6:
- `src/lib/visual-intent/semantic-seed.ts`: prompt genérico não cai em default universal.
  Cada dimensão (ritmo, composição, tipografia, densidade, imagem, forma, escala) recebe
  entropia semântica própria (nicho ≠ público ≠ objetivo ≠ posicionamento). Zero aleatoriedade.
- Constraints ganham dimensões `shadow` e `container` (full-bleed/boxed) em pt/en/es, mais
  `sin bordes redondeados`, `rejilla densa`, `editorial grid`. Implicações: sharp ⇒ rounded+pill
  proibidos; sombra proibida cancela toda intensidade; full-bleed container ⇔ imagem sangrada.
- Tokens executáveis novos: `shape.shadowStrategy`/`shape.shadow` (`--nx-shadow`),
  `layout.bleed`, `composition.axis`, `composition.alignment` inclui `right`.
  Escala tipográfica deixa de ter clamp universal (multiplicadores de feel/densidade/ritmo).
- `decideOpening` tem `guardOpening`: abertura jamais contraria composição proibida.
- Fallback: `repairSiteStructure` usa `ctx.plannedSections` (blueprint) acima do contrato;
  `.nx-person` sem `!important`.
- Gate deixou de ser observacional: em `ai-builder.functions.ts` roda validar → reparar → revalidar
  (2 tentativas) e, se persistir violação, `publishBlocked = true`.
- `src/lib/design-tokens/visual-repair.ts`: reparo determinístico derivado dos tokens do projeto.
- Caminho de emergência (`buildLocalBuilderHtml`) não usa mais Inter fixo: fonte de corpo derivada do briefing.
- Renderer React: `ProjectTokenStyle` aplica as 8 variantes de SectionHead, sombra, raio, sangria e tipografia por token.

Testes: `src/lib/visual-intent/__tests__/visual-sovereignty-v6.test.ts` (11/11). Suíte total 560/560.
