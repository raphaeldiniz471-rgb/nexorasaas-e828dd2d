---
name: Contrato de Pedido e Validação de Coerência do Assistente
description: Interpretação obrigatória do pedido (intent/objetivo/tema/formato/restrições/contexto) e validação pós-geração que bloqueia respostas fora do assunto no Assistente Nexora
type: feature
---
Módulo: `src/lib/assistant/reliability/request-contract.ts` (puro, determinístico, sem IA/rede).

Fluxo obrigatório: ENTENDER → PLANEJAR → EXECUTAR → VALIDAR → RESPONDER.

- `buildRequestContract(message, history)` → `{intent, objective, mainTopic, topicTerms, requestedFormat, constraints, expectedOutput, topicFromContext}`; referências ("isso", "continue", "aprofunde") resolvidas pelo histórico real. Referências/metapalavras nunca são tema.
- `contractPromptBlock(contract)` injeta o contrato como requisito obrigatório na geração.
- `validateAgainstContract` (segunda análise independente): tema por stems (≤2 termos exigem todos; 3+ exigem ≥34%, mín. 2), formato por sinais estruturais (apostila, resumo, tabela, plano, roteiro, código, lista, apresentação, questões, aula, curso, tradução, texto), cumprimento de restrições, coerência de contexto, comprimento mínimo por formato de criação. Admissão honesta de limitação é válida.
- Resposta inválida NUNCA é exibida: regeneração controlada (máx. 3 tentativas em `src/routes/api/assistant-chat.ts`, 2 em `intents.server.ts`) com os motivos da falha; esgotado, entrega `contractClarification` pedindo só o essencial, sem inventar conteúdo.

Testes: `src/lib/assistant/reliability/__tests__/request-contract.test.ts` (14). Suíte do assistente: 74/74.
