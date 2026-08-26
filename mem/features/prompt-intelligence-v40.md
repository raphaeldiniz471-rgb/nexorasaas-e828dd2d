---
name: Prompt Intelligence Layer V40
description: Camada semântica que interpreta o prompt antes da geração — separa identidade, fato, intenção, preferência, restrição, inferência e ausência
type: feature
---
Módulo: `src/lib/prompt-intelligence/` (`types.ts`, `semantic-interpreter.ts`, `context-directive.ts`).
Fluxo: Prompt → V40 (`interpretUserPrompt`) → contexto semântico → V39 anti-repetição → composição → contextual copy → design → validação.

Regras:
- identidade ≠ instrução (nome próprio nunca vira copy); fato ≠ intenção ≠ preferência ≠ restrição; inferência ≠ fato; componente ≠ conteúdo.
- `missingInformation` marca tudo que o usuário não informou como `unknown`; ausência NUNCA autoriza invenção (endereço, telefone, preço, avaliação, prêmio, estatística, depoimento).
- Restrições explícitas têm prioridade máxima e sobrepõem preferências.
- Seções decididas por `render | adapt | remove` conforme disponibilidade de dado real — sem sequência fixa.
- Depoimentos só existem com dado fornecido (`source = user_provided`); sem dado → `testimonial_data = unavailable`.
- Validação pré-geração com 18 perguntas internas; raciocínio interno nunca é exposto (apenas `safeSummary`).

Integração: `src/lib/ai-builder.functions.ts` monta `compositionDirective = buildSemanticDirective(ctx) + visualPlan.directive` e usa `ctx.brand.value` como marca soberana. Testes: `src/lib/prompt-intelligence/__tests__/prompt-intelligence.test.ts` (15).
