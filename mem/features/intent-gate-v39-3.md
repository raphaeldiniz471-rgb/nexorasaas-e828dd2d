---
name: Intent Gate V39.3 — polaridade de cláusula na classificação
description: Palavras-chave dentro de cláusulas negativas ("não use layout de SaaS") não classificam mais o projeto
type: feature
---
Módulo: `src/lib/project-intent-classifier.ts`.

Regras:
- `stripNegativeClauses(prompt)` remove cláusulas negativas (PT/EN/ES), incluindo listas herdando cabeçalho negativo terminado em `:` ("Não use:").
- Classificação (`classifyProjectIntent`), `detectExplicitApplicationIntent` e `SOFTWARE_SIGNALS` só olham o texto POSITIVO.
- Pedido explícito de site (`EXPLICIT_WEBSITE_RX`) é soberano sobre palavras-chave de software; ecommerce continua detectado dentro desse ramo.
- SaaS/Application reais permanecem inalterados.

Testes: `src/lib/__tests__/intent-negative-clause.test.ts` (4). Suíte total 620.
