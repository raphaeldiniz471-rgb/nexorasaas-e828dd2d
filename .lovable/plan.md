# Evolução do sistema de apostilas/PDFs da Nexora

Tudo é feito sobre o sistema que já existe (`src/lib/documents/*`, tabelas `nexora_documents`, `nexora_document_versions`, `nexora_document_jobs`, `nexora_document_job_events`, páginas `/documentos`). Nenhum motor, tabela ou tela paralela. Continua sem IA externa para o texto.

## O que existe hoje (verificado)
- Pipeline em etapas com checkpoint e retomada: pesquisa (Wikipédia pt) → plano → capítulos → visuais → layout → PDF → auditoria → correção (até 2 reparos).
- PDF próprio com capa simples, sumário com links, cabeçalho/rodapé, numeração, mapa mental, linha do tempo, tabela, destaque, exercícios e gabarito.
- Imagens: 1 por capítulo, só busca Wikipédia, só JPEG, sem legenda numerada nem registro completo de licença.
- Versões: cada edição cria nova versão; ainda não há comparar/restaurar/duplicar na tela.
- Aula → apostila: hoje só manda "apostila sobre <título>", sem usar o conteúdo da aula.
- Validação: checa conteúdo, exercícios, PDF válido e links; não checa layout (páginas vazias/cheias, títulos órfãos, imagens).

## O que será feito

1. **Entendimento automático ampliado** — o sistema passa a inferir sozinho: tipo (apostila, revisão, resumo, guia, ebook, manual, ENEM, concurso, lista, prova, simulado, relatório), páginas desejadas ("40 páginas"), nível, público, disciplina e se precisa de imagens, gráficos, tabelas e exercícios. Nenhuma pergunta ao usuário.
2. **Estrutura por tipo** — cada tipo ganha seu roteiro de seções (ex.: prova = capa + questões + gabarito separado; revisão = resumo + quadros + questões; apostila = capa, apresentação, objetivos, sumário, capítulos, exercícios, gabarito, conclusão, referências, fontes das imagens).
3. **Imagens com função editorial** — cada capítulo decide se uma imagem ajuda (compreender, comparar, contextualizar); termos de busca adaptados à disciplina (mapas, células, pinturas, experimentos…). Busca em cadeia: Wikimedia Commons com licença → Wikipédia → ilustração gerada pela Nexora → sem imagem com layout ajustado. Nunca imagem aleatória ou repetida. Aceita PNG convertendo quando possível; descarta baixa resolução.
4. **Legendas e créditos** — "Figura N — …" em cada imagem e página final "Fontes das imagens" com URL, título, autor, licença, fonte, data de acesso e página.
5. **Posicionamento inteligente** — largura total, lateral ao texto ou em box, escolhido pela proporção, resolução e quantidade de texto.
6. **Gráficos e diagramas próprios** — novos blocos desenhados no PDF: gráfico de barras (só com números reais do texto), fluxograma de etapas, quadro comparativo; além de timeline, tabela e mapa mental já existentes.
7. **Visual profissional** — capa por disciplina (cor, faixa, disciplina, nível, imagem de capa quando houver), aberturas de capítulo, boxes "Atenção/Exemplo/Curiosidade", separadores, sumário com número da página e **marcadores do PDF** (índice lateral).
8. **Validação de layout + autocorreção** — novas checagens: páginas quase vazias ou lotadas, título sozinho no fim da página, tabela que estoura, imagem fora da margem ou deformada, legenda/fonte faltando, texto duplicado. Cada problema tem correção automática (reorganizar, quebrar tabela, redimensionar imagem, trocar imagem) e revalidação. PDF com falha grave não é entregue como "pronto".
9. **Aula → material de verdade** — ao transformar uma aula, usa título, objetivo, explicações, exemplos, exercícios e respostas da aula, disciplina e plano. Suporta apostila, PDF, slides, lista de exercícios, prova, simulado e revisão. Questões criadas no documento podem voltar para os exercícios da aula.
10. **Assistente controla documentos** — entende "crie uma apostila de 40 páginas para o ENEM", "transforme essa aula em apostila", "melhore a apostila que você criou", "adicione imagens", "refaça a capa", "versão resumida", "crie um simulado baseado nela". Lembra o último documento da conversa.
11. **Versões na tela** — em `/documentos/:id`: lista de versões com nota (v1 inicial, v2 imagens…), abrir, comparar (o que mudou), restaurar (cria nova versão, nada é apagado), duplicar e regenerar.
12. **Etapas visíveis e tempo real** — o card no chat e a página mostram a etapa real (Analisando, Estruturando, Pesquisando imagens, Montando páginas, Gerando PDF, Validando, Corrigindo, Pronto) via atualização em tempo real, sem ficar consultando repetidamente. Dashboard atualiza sozinho.
13. **Créditos** — usa o motor de créditos atual: reserva antes, confirma só ao concluir, devolve em falha; regeneração e melhorias com custo próprio e sem cobrança dupla.
14. **Eventos** — reaproveita o registro de eventos do documento, com os nomes pedidos (generation_started, image_selected, validation_failed, auto_corrected, version_created, downloaded, regenerated…).

## Testes antes de entregar
- Testes automáticos de entendimento, estrutura por tipo, validação e autocorreção.
- Gerar de verdade: apostila de História com imagens, prova de Matemática com gráfico, e Aula → apostila; abrir o PDF página por página e corrigir o que estiver errado.

## Limites honestos
- Imagens geradas pela Nexora dependem do gerador de imagens e dos créditos de IA do espaço de trabalho; se indisponível, o layout se adapta sem imagem.
- Nem todo assunto tem imagem livre adequada; nesses casos não será colocada imagem.
- O banco de dados precisa estar ligado (ele pausou várias vezes) para o teste completo.

## Detalhes técnicos
- `brain.ts`: `DocSpec` ganha `kind` ampliado, `subject`, `targetPages`, `wantsCharts`, `sourceLesson`; blueprint por tipo em novo `blueprints.ts`.
- `engines.server.ts`: `findChapterImage` → cadeia Commons (`prop=imageinfo&iiprop=extmetadata`) → Wikipédia → `imagegen` via gateway (`openai/gpt-image-2.5-sunburst`, guardado no storage existente) → null. `ImageAsset` ganha `author, license, accessedAt, page, width, height, caption, role`.
- `render.server.ts`: blocos `bar_chart`, `flow`, `compare`; imagem `full|side|boxed`; capa por disciplina; `/Outlines` e números no sumário (2 passes); decodificação PNG simples (sem alfa) ou recusa.
- `quality.ts`: métricas de layout vindas do render (`fill`, órfãos, overflow) e códigos com módulo de reparo; orquestrador trata `CORRECTING` por código.
- Migração aditiva: colunas `source_lesson_id`, `source_journey_id`, `origin`, `size_bytes` em `nexora_documents`; `parent_version`, `restored_from` em versões; Realtime para `nexora_document_jobs` e `nexora_documents`. RLS atual preservada.
- `aulas.server.ts` `lessonToOutput`: passa o conteúdo da lição para `createDocument` e exporta questões para `edu_*`.
- Intenções no `capabilities/registry.ts` e `education/intent/lexicon.ts`; referência do último documento no histórico da conversa.
