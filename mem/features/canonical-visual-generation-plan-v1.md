---
name: Canonical Visual Generation Plan V1
description: Plano visual canônico único por geração (planId, versão, fingerprint, divergence guard e telemetria) consumido por tokens, arquitetura, renderer, LLM e fallback
type: feature
---
Módulo: `src/lib/visual-intent/visual-generation-plan.ts`.

Cadeia: PROMPT → `resolveCanonicalVisualPlan` → { ProjectDesignTokens, Architecture Director, Renderer, LLM Directive, Fallback, Fidelity Gate, Telemetria }.

Regras:
- `buildVisualGenerationPlan` só pode ser chamado por este módulo (ponto único de criação).
- 1 `generationId` = 1 plano canônico. Consumidores usam `resolveCanonicalVisualPlan(input, consumer)` e são registrados em `consumers`.
- Identidade: `planId` determinístico, `planVersion`, `fingerprint` visual (`vfp_...` sobre tipografia/container/ritmo/grid/radius/composição/imagery/motion/cor) e `seed`.
- Regeneração é EXPLÍCITA (`regenerateVisualPlan`) → planVersion+1 com `history`. Legacy usa `hydrateLegacyVisualPlan`.
- Divergence guard: segunda tentativa com prompt diferente registra erro `[visual-plan][divergence]` e o plano original prevalece.
- Architecture Director não cria plano: consome `input.visualPlan`/`generationId`; recompose reusa o MESMO plano (só reordena estrutura).
- AI Builder usa `canonicalGenerationId(projectId, name, message)`, deriva tokens/diretiva do plano canônico, persiste `plan.canonical` em `nexora_visual_intent` e loga `visualPlanTelemetry`.

Testes: `src/lib/visual-intent/__tests__/canonical-visual-plan.test.ts` (8/8). Suíte total 531/531, typecheck limpo.
