# Plano: Planilha vira PDF automaticamente no chat

## Resultado
Quando você pedir uma planilha ao Assistente (por exemplo, "gere uma planilha de gastos mensais" ou "faça uma planilha de estudos"), ele cria a planilha e já envia o PDF dela no chat, pronto para baixar. Você não precisa pedir o PDF.

## Como vai funcionar
1. **Reconhecer o pedido**: frases como "gerar", "criar", "montar" ou "fazer" junto com "planilha" passam a ser tratadas como pedido de planilha em PDF, mesmo sem a palavra "PDF". Uma pergunta como "o que é uma planilha?" continua recebendo uma resposta normal.
2. **Criar a planilha**: o Assistente monta as colunas e linhas com base no seu pedido, usando os valores que você informou. Se você não passar valores, a planilha sai como modelo, com as colunas prontas e as linhas em branco para preencher. Nenhum número é inventado.
3. **Desenhar a tabela no PDF**:
   - O PDF mostra uma tabela de verdade, com cabeçalho destacado, linhas alternadas e colunas alinhadas.
   - Tabelas largas saem com a folha deitada.
   - Tabelas longas continuam em outras páginas, repetindo o cabeçalho.
   - Quando houver valores, aparece uma linha de totais no fim.
4. **Entregar no chat**: a resposta vem com um resumo curto e o botão de baixar o PDF, igual às apostilas.
5. **Segurança contra erro**: se a geração falhar, aparece um aviso claro para pedir de novo, nunca "Internal server error".

## Validação
- Testar três pedidos: uma planilha de gastos com valores, uma planilha de estudos sem valores (modelo) e uma planilha larga com muitas colunas.
- Conferir as páginas do PDF como imagem: sem texto cortado nem sobreposto, cabeçalho repetido nas páginas seguintes e totais certos.
- Confirmar que perguntas comuns com a palavra "planilha" não geram PDF.

## Detalhes técnicos
- `native-brain.server.ts`: nova detecção de intenção de planilha com `pdf: true`, `intent: "criar_planilha"`, sem capturar perguntas conceituais.
- `intents.server.ts`: geração pelo `generateContent` existente, com saída em JSON pequeno (`{title, columns[], rows[][], totals?}`), validação e fallback para modelo em branco. Gera a ação `create_pdf` com `table`.
- `pdf.server.ts` / `agent.server.ts`: novo renderizador de tabela em PDF-1.4 (paginação, cabeçalho repetido, orientação automática, acentos), reaproveitando a entrega de artefatos que já existe. O fluxo de `assistant-chat.ts` não muda, porque ele já anexa o arquivo.
- Testes em `src/lib/assistant/__tests__`: detecção de intenção e paginação da tabela.
