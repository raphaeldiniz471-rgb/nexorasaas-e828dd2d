# Plano: corrigir respostas fora do assunto no Assistente

## Resultado
O Assistente responderá cálculos simples de forma determinística e bloqueará respostas que não correspondam à pergunta atual.

## Mudanças
- Reconhecer variações naturais de operações matemáticas, incluindo “divido por”, “dividir por” e “divisão por”.
- Resolver cálculos antes de qualquer geração textual, busca ou fallback, preservando precedência matemática.
- Impedir que uma consulta matemática seja transformada em busca enciclopédica.
- Ampliar a validação final para exigir correspondência semântica entre pergunta e resposta também em assuntos gerais.
- Fazer o fallback usar exclusivamente a mensagem atual, nunca conteúdo anterior como resposta substituta.
- Adicionar regressões para o caso `437 dividido por 10 + 3` e variações, além de resposta deliberadamente fora do assunto.
- Validar testes e o estado final do aplicativo.

## Detalhes técnicos
O cálculo será executado pelo parser aritmético seguro já existente, sem `eval` e sem IA. O resultado esperado para `437 dividido por 10 + 3`, pela precedência convencional, é `46,7`.
