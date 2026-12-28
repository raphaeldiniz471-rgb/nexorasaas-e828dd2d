---
name: Visual Differentiation Engine V4
description: Restrições visuais multilíngues (positivas/negativas) sobrevivendo do prompt até tokens, CSS e DOM final
type: feature
---
Cadeia oficial (sem segundo motor): PROMPT → `extractVisualConstraints` → `interpretPrompt` →
Creative Director → Canonical Visual Plan → `buildProjectDesignTokens` → CONSTRAINT RESOLVER →
Architecture Director → Renderer/Fallback → Fidelity Gate.

Módulos:
- `src/lib/visual-intent/visual-constraints.ts` — vocabulário semântico pt/en/es; polaridade
  `required | forbidden | preferred`; evidência real do prompt; regras de implicação
  (sans ⇒ serif proibido; rounded proibido ⇒ pill proibido; no motion ⇒ toda intensidade proibida;
  denso ⇒ whitespace extremo proibido); fingerprint próprio.
- `src/lib/design-tokens/constraint-resolver.ts` — decisão incompatível é SUBSTITUÍDA (nunca ignorada)
  e registrada em `tokens.constraintSubstitutions`.
- Body/display/mono derivados do plano (`BODY_POOLS`); Inter deixou de ser universal.
- Fallback (`website-semantic-fallback.server.ts`) usa `ctx.plannedSections` do blueprint; sem sequência
  universal, sem CTA forçado no caminho blueprint, sem link Inter incondicional; SectionHead tem 8 variantes
  derivadas de `composition.sectionComposition`.
- Gate `auditDesignTokenFidelity(html, tokens, constraints)` mantém `{ ok, score, violations, checked }`
  e acusa `CONSTRAINT_*` para serif/rounded/motion/densidade/grid/assimetria/whitespace/gradiente,
  inclusive contra o CSS final.

Testes: `src/lib/visual-intent/__tests__/visual-differentiation-v4.test.ts` (18/18); suíte total 549/549.
