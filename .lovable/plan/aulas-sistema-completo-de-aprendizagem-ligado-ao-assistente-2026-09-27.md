# Aulas: sistema completo de aprendizagem ligado ao Assistente

## Objetivo
Transformar o sistema de estudos que já existe em "Aulas". O Assistente decide o que fazer, e Aulas é o lugar onde o aluno estuda. Nada é refeito do zero: o plano amplia as tabelas `edu_*`, o orquestrador, os "cérebros" de ensino e o motor de intenções que já existem. A correção de respostas, o plano de estudos, a adaptação e a busca de vídeos seguem as regras próprias da Nexora, sem IA externa, como manda o projeto.

## O que o aluno vai ver
- A área **Aulas** (/aulas) volta ao menu, com seções internas: Hoje, Meus planos, Calendário, Aulas, Progresso, Desempenho, Revisões, Dificuldades, Exercícios, Simulados e Histórico. As telas antigas /estudos passam a abrir /aulas.
- **Hoje:** mostra, na ordem, a aula do dia (matéria, assunto e minutos), os exercícios, a revisão e o vídeo recomendado, cada um com seu botão.
- **Aula interativa:** segue as 13 partes pedidas. No meio da aula, o sistema faz perguntas e espera a resposta: se estiver certa, avança; se estiver errada, explica a confusão e revisa. No fim sempre vêm o vídeo e os exercícios.
- **Retomada:** "Você parou em 68% da aula" com as opções Continuar, Reiniciar e Revisar. O aluno volta para a mesma parte da aula e da questão, com as respostas já preenchidas e o ponto do vídeo onde parou.
- **Exercícios:** de 3 a 10 ou mais, conforme o tamanho da aula, em vários tipos. As respostas corretas ficam escondidas até o botão ENVIAR RESPOSTAS. Depois do envio aparecem a nota (por exemplo 8/10, 80%), o resultado de cada questão (certa, errada ou parcial), a resposta enviada, a resposta esperada e a explicação.
- **Planos:** um pedido como "ENEM em 30 dias, 2h por dia" vira um plano organizado por dias, módulos, matérias, aulas, exercícios, revisões e avaliações. Cada plano tem situação (ativo, pausado, concluído ou arquivado), datas, progresso e calendário.
- Tudo atualiza sozinho, sem recarregar a página: progresso, painel e saldo de créditos.

## Assistente como cérebro
O motor de intenções ganha as 28 intenções pedidas: CREATE_LEARNING_PLAN, START/RESUME/PAUSE/COMPLETE_LESSON, SUBMIT/GRADE_ANSWERS, REVEAL_CORRECT_ANSWERS, EXPLAIN_MISTAKES, CREATE_QUIZ/SIMULATION/REVIEW/REINFORCEMENT, FIND/PLAY_LEARNING_VIDEO, TRACK_VIDEO_PROGRESS, COMPLETE_VIDEO, SHOW_PROGRESS/PERFORMANCE, UPDATE_STUDY_PLAN, CHANGE_SCHEDULE, DETECT_DIFFICULTY, GENERATE_STUDY_MATERIAL e CONVERT_LESSON_TO_PDF/SLIDES.
- Cada intenção chama uma ação real no orquestrador e responde no chat com um link que abre a parte certa de Aulas.
- O Assistente pergunta só o que falta de verdade. Ele extrai do próprio pedido a prova, o prazo, as horas por dia e a matéria.
- Pedidos como "transforme essa aula em apostila/slides/prova" usam a última aula aberta como contexto. Apostila e prova usam o sistema de Documentos que já existe. Slides viram um novo tipo de PDF em formato paisagem, uma página por tópico.
- O Capability Router passa a conhecer as novas capacidades.

## Correção inteligente (sem IA externa)
- **Respostas abertas:** a nota é dada por critérios, como conceitos-chave, sinônimos e paráfrases (a partir de uma lista própria de sinônimos e da forma básica das palavras), cobertura das ideias esperadas e presença de justificativa. A escala vai de 0 a 4 e classifica em correta, parcial ou incorreta. Quando a nota fica perto do limite, a correção é marcada como "necessita revisão" e guarda o nível de confiança.
- **Matemática:** o sistema lê o número e a unidade e confere os passos intermediários. Método certo com erro de conta recebe crédito parcial.
- **Ciências, Humanas, Linguagens e Redação:** cada área tem seus próprios critérios.
- A correção acontece só no servidor. O gabarito continua trancado em `edu_question_keys`, e as respostas ficam travadas depois do envio.

## Adaptação, revisões e vídeos
- **Dificuldade detectada** (nota menor que 60% ou erros repetidos): o sistema cria uma revisão (explicação curta, exemplo, exercício, vídeo e nova avaliação), coloca uma aula de reforço no plano e reorganiza os próximos dias.
- **Domínio do conteúdo:** o sistema avança, aumenta a dificuldade e libera o próximo conteúdo.
- **Vídeo:** a busca procura por assunto e idioma e confere se o título tem relação com o tema. Um vídeo sem relação clara é descartado. Se nada servir, a aula mostra "não encontramos vídeo externo adequado" e um resumo narrado em texto, nunca um vídeo aleatório. Início, pausa, retomada, percentual assistido e conclusão são registrados quando o vídeo aberto for do YouTube.
- **Simulados:** usam o motor que já existe e levam em conta o que o aluno estudou e o desempenho anterior.

## Créditos
Usa as funções de créditos que já existem (reservar, confirmar e devolver). Criar plano, aula, exercícios, simulado e materiais derivados custa créditos. Os valores são ajustáveis e começam baixos. Sem saldo, a ação não começa e nada fica pela metade. Correção, progresso e vídeos não custam créditos.

## Detalhes técnicos
- **Migração (ampliando o que existe):**
  - Ampliar `edu_journeys`, que passa a ser o plano: status, datas, `daily_minutes` e prioridade.
  - Criar `edu_study_days`, que é o cronograma diário ligado aos itens do plano.
  - Ampliar `edu_lessons` com seções e `size`.
  - Criar `edu_lesson_progress`, com seção, percentual, questão atual, rascunhos de resposta e posição do vídeo.
  - Criar `edu_lesson_sessions`, com início, pausas e tempo ativo.
  - Criar `edu_lesson_interactions`, para as perguntas feitas durante a aula.
  - Criar `edu_video_progress`, com status e percentual.
  - Ampliar `edu_answers` com critérios, pontuação de 0 a 4, confiança e `needs_review`.
  - Criar `edu_reviews`.
  - Criar `edu_difficulties`.
  - Reusar `edu_events` e padronizar os eventos: lesson_*, video_*, answers_*, review_created, study_plan_*, performance_updated.
  - Todas as tabelas terão `user_id`, GRANTs, RLS em que o dono lê e escreve apenas os próprios rascunhos e progresso, e nota e gabarito escritos só pelo servidor. Também índices por usuário e data, e publicação no Realtime.
- **Código novo:**
  - `src/lib/education/grading.ts`, com correção pura por área e testes.
  - `planner` para dividir o plano em dias.
  - `lesson-flow` para seções e checkpoints.
  - `video.server.ts`, com filtro de relevância.
  - Novas funções no `education.functions.ts`.
  - Intenções em `intent/lexicon.ts` e `engine.server.ts`.
  - Registry do Router.
- **Rotas:** `/aulas` (com as seções), `/aulas/plano/$id`, `/aulas/aula/$id` e `/aulas/exercicios/$id`. Hoje fica em /aulas. As rotas /estudos redirecionam para /aulas.
- **Tempo real:** assinatura nas tabelas de progresso, aulas e créditos, que atualiza as consultas abertas.
- **Verificação:**
  - Testes do corretor (paráfrase, crédito parcial em matemática e caso de incerteza).
  - Teste completo com uma conta de teste: pedido no chat, plano, Hoje, aula com interação, saída e retomada, vídeo, envio de exercícios, correção, revisão criada e painel atualizado.
  - Limpeza dos dados de teste no fim.

## Limites honestos
- Sem IA externa, a correção por sentido cobre sinônimos e paráfrases comuns, mas não "lê" como um professor. Casos em dúvida ficam marcados para revisão.
- O percentual assistido só pode ser medido em vídeos do YouTube abertos dentro da Nexora.
- O conteúdo das aulas continua vindo das fontes pesquisadas, como a Wikipédia.
