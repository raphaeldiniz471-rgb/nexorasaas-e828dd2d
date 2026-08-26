---
name: AI Design Generation Engine V1
description: Geração visual dirigida por intenção do prompt (prompt interpreter, creative director, structural engine, anti-repetição e quality gate de fidelidade)
type: feature
---
Módulo: `src/lib/visual-intent/`.

Cadeia: PROMPT → `interpretPrompt` → `runCreativeDirector` → `buildExperienceArchitecture` → `computeFingerprint`/`recompose` → `buildRenderDirective` → renderer (`chatBuilder`).

Regras:
- Nicho NUNCA é template; é apenas uma variável. Substituiu `buildDesignPlan` na diretiva de composição do `chatBuilder`.
- Hierarquia absoluta (`constraint-priority.ts`): usuário explícito > objetivo do projeto > inteligência Nexora > boas práticas > defaults.
- Nada entra na página sem `why` + `evidence` (trecho real do prompt). Prompt genérico (`specificity < 0.35`) libera DEFAULT INTELLIGENCE.
- Sem hero obrigatório e sem ordem canônica: `opening` pode ser statement, gallery, editorial, interface, immersive, product, demo, commercial, navigation, image ou hero.
- Anti-repetição: fingerprint estrutural persistido em `public.nexora_visual_intent`; similaridade Jaccard > 0.72 força `recompose` (até 3x) sem violar pedido explícito.
- Quality Gate de fidelidade (`prompt-fidelity-gate.ts`) entra no `runWithQualityGate` do `chatBuilder` — reprovação regenera automaticamente, sem pedir confirmação.
- Traceabilidade prompt → decisão salva em `nexora_visual_intent` (reasoning + traceability + plan).

Testes: `src/lib/visual-intent/__tests__/visual-intent.test.ts` (14/14).
