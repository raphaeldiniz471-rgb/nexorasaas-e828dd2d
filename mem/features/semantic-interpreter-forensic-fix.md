---
name: Correção Forense do Interpretador Semântico e Motor de Estrutura
description: Extração contextual (não-gulosa), negação por cláusula e modelo de prioridade onde densidade nunca apaga conteúdo pedido
type: feature
---
Módulos: `src/lib/visual-intent/semantic-extraction.ts`, `prompt-interpreter.ts`, `structural-generation-engine.ts`.

Regras:
- Extração por segmento/cláusula com papel semântico: heading vira business/niche, nunca `goal`. `goalIntent = { primary, channel }` (ex.: scheduling + whatsapp).
- Polaridade é de CLÁUSULA (`sem cards, com agendamento` = duas intenções). Frase negativa terminada em `:` propaga negação para a lista seguinte.
- `explicitSectionRequests` (pedido positivo) prevalece sobre menção da mesma seção dentro de frase negativa; `negativeStructureHints` bloqueiam seções nunca pedidas.
- Prioridade: EXPLICIT 100 > STRONG_INTENT 80 > CONVERSION 70 > SEMANTIC 50 > DEFAULT 20. Densidade é SOFT CAP: nunca remove EXPLICIT/CONVERSION; `requestedSectionCount` ("crie 8 seções") eleva o cap e preenche com seções contextuais determinísticas.

Testes: `src/lib/visual-intent/__tests__/semantic-extraction.test.ts` (8). Suíte 615/615.
