# Plano: apostilas feitas 100% pela Nexora e PDF entregue no chat

## O que muda para você
1. **Sem IA externa**: a apostila passa a ser escrita pelo próprio sistema da Nexora, sem depender de serviço de IA nem dos créditos de IA do espaço de trabalho. O sistema pesquisa o tema em fontes públicas e confiáveis, como a Wikipédia em português, que já é usada hoje. Depois organiza esse material em capítulos, seções, linha do tempo, mapa mental, exercícios, gabarito e referências.
2. **Pedido aberto até o PDF chegar**: quando você pede uma apostila no chat:
   - Aparece uma mensagem de progresso ("Pesquisando…", "Escrevendo capítulo 3 de 9…", "Montando o PDF…"). Ela se atualiza sozinha.
   - O pedido só termina quando o PDF aparece nessa mesma mensagem, com o botão de baixar.
   - Se você sair e voltar ao chat, a mensagem continua de onde parou e entrega o PDF ao terminar.
   - Se uma etapa falhar, o sistema tenta de novo sozinho. O pedido nunca fecha sem PDF e nunca mostra "Internal server error".
3. **Nada inventado**: o conteúdo vem só do que foi pesquisado, e cada capítulo mostra a fonte usada. Se o tema tiver pouco material nas fontes, a apostila fica menor, mas completa e honesta. O sistema não enche o texto com dados inventados.

## Como a Nexora vai escrever sem IA
- **Pesquisa**: busca o artigo principal do tema e os artigos ligados a ele, com os parágrafos completos e as datas.
- **Planejamento**: os capítulos seguem as seções reais dos artigos, como "Antecedentes", "A expedição" e "Consequências", em uma ordem pedagógica: introdução, contexto, desenvolvimento, consequências e conclusão.
- **Redação**:
  - Cada capítulo junta os parágrafos mais importantes da sua seção e tira repetições.
  - Cria "pontos-chave" a partir das frases com datas, nomes e causas.
  - Monta um resumo curto no fim do capítulo.
- **Linha do tempo**: sai das frases que têm anos, em ordem cronológica.
- **Mapa mental**: o centro é o tema, cada ramo é um capítulo e as folhas são os pontos-chave.
- **Exercícios**:
  - Perguntas de lacuna e de verdadeiro ou falso, com gabarito, feitas a partir de fatos do texto.
  - Perguntas de "qual evento veio primeiro", feitas a partir da linha do tempo.
- **Imagens**: as imagens reais das fontes continuam, com a origem de cada uma.
- **Controle de qualidade**: o mesmo de hoje, ajustado para o conteúdo gerado pela Nexora.

## Validação
- Gerar pelo chat três apostilas: "Descobrimento do Brasil", "Fotossíntese" e "Revolução Francesa". Cada uma deve chegar com o PDF no chat, sem nenhuma chamada de IA.
- Conferir as páginas de cada PDF como imagem: capa, sumário, mapa mental clicável, capítulos, linha do tempo, exercícios, gabarito e referências, sem texto cortado.
- Sair do chat no meio da geração, voltar e confirmar que o PDF é entregue na mesma mensagem.

## Detalhes técnicos
- `src/lib/documents/engines.server.ts`: remover `generateContent` e trocar por:
  - `researchTopic`, que busca o artigo completo com seções (MediaWiki `action=parse`/`extracts`) e artigos relacionados.
  - `planDocument` e `writeChapter` determinísticos, com seleção extrativa por pontuação de frases (termos do tema, datas, entidades), deduplicação e resumo.
  - `createExercises` feito por regras (cloze, V/F, cronologia).
- `quality.ts`: o mínimo de caracteres por capítulo passa a depender do material disponível, e a checagem de fonte fica obrigatória.
- `src/lib/assistant/intents.server.ts`: um pedido de apostila cria o documento e responde com um marcador `[[nx-doc-job:<id>]]`.
- `src/components/assistant/assistant-chat.tsx`: o marcador vira um cartão de progresso que chama `runNexoraDocumentStep` em ciclo até COMPLETED. Nesse ponto ele grava o PDF em `assistant_artifacts` e mostra o botão de baixar. Em FAILED, tenta de novo automaticamente com `retryNexoraDocumentJob`. O cartão retoma ao recarregar o chat.
- Remover o uso do Lovable AI no fluxo de apostilas. As demais funções do Assistente continuam como estão.
