# Reformulação integrada de Cursos, Aulas e Jornada

## Objetivo
Transformar a experiência atual de Aulas em uma plataforma educacional premium inspirada na referência enviada, sem copiar conteúdo ou identidade externa. A implementação continuará dentro do Assistente Nexora, usando a jornada existente como curso, o motor pedagógico atual, o Credit Engine e as tabelas `edu_*` como fonte única.

## Estado confirmado
- A central atual já reúne objetivo, próxima ação, cronograma, disciplinas, materiais, desempenho e atualização em tempo real.
- A experiência de aula ainda usa a tela antiga de Estudos; por isso a entrada premium e a aula detalhada parecem dois produtos diferentes.
- Já existem progresso retomável, sessões, vídeos, exercícios, gabarito protegido, revisões, memória de domínio, documentos, Dashboard e integração com o Assistente.
- Não existem capa vinculada à jornada nem avaliação de 0–5 estrelas da aula.
- A geração atual pode criar questões abertas, verdadeiro/falso e alternativas em quantidade variável; a nova fixação da aula precisa ser exclusivamente múltipla escolha com cinco opções.
- O banco contém dados reais em uso; todas as mudanças serão aditivas e compatíveis.

## Experiência final

### 1. Cursos dentro da aba Aulas
- Reaproveitar `edu_journeys` como entidade de curso do usuário; não criar um catálogo paralelo.
- Exibir primeiro uma visão “Meus cursos” com cards de capa, nome, descrição, duração, total de aulas, progresso, status e ação contextual.
- Manter acesso direto à central do curso e oferecer criação por objetivo com duração de 7, 15, 30, 60 ou 90 dias.
- Preservar `/aulas` como rota compatível e Aulas como área interna do Assistente.

### 2. Capa contextual automática
- Ao criar um curso, derivar tema, disciplina e conceitos do contexto pedagógico já salvo.
- Gerar uma capa exclusiva com o modelo de imagens disponível, usando composição horizontal premium, sem texto incorporado e sem marcas externas; o nome será renderizado pela interface para permanecer legível e acessível.
- Salvar a imagem no armazenamento privado, persistir caminho, prompt, estado e eventual mensagem segura de falha na própria jornada.
- Mostrar geração em andamento e permitir tentar novamente quando houver falha; nunca reutilizar silenciosamente a mesma capa em cursos diferentes.
- Cursos antigos receberão capa sob demanda, sem alterar seus planos ou progresso.

### 3. Dashboard do curso
- Criar um topo visual com capa, objetivo, descrição, duração, aulas, exercícios, aproveitamento, última aula e progresso real.
- Manter a ação principal “Continuar estudando”, ligada ao recomendador existente, e o cronograma como conteúdo central.
- Organizar visão geral, aulas, materiais, exercícios, simulados e desempenho com navegação compacta no desktop e fluxo vertical no celular.
- Cronograma completo do Dia 01 ao Dia N, com título, disciplina, assunto, descrição, duração, progresso, status e ação “Acessar”, “Continuar” ou “Revisar”.
- Bloqueio será derivado dos pré-requisitos já existentes, não apenas decorativo.

### 4. Planejamento da jornada
- Validar a duração escolhida e gerar o cronograma antes de abrir a primeira aula.
- Preservar a árvore existente Curso/Objetivo → Disciplina → Assunto; cada aula corresponderá a um único assunto completo.
- Distribuir assuntos sem fragmentação artificial ou repetição, respeitando pré-requisitos, tempo diário, objetivo e nível medido.
- Preencher o contexto persistido dos itens existentes quando ele estiver vazio, sem apagar ou recriar históricos.

### 5. Página premium da aula
- Substituir internamente a visualização antiga da aula, mantendo a mesma rota e os mesmos identificadores.
- Cabeçalho com breadcrumb, Dia X de N, título, disciplina, objetivo, duração e progresso persistido.
- Navegação da aula: Introdução → Vídeos → Conteúdo → Exemplos → Resumo → Exercícios → Feedback.
- Conteúdo dividido em blocos pedagógicos, usando as estratégias atuais por matéria: conceito, explicação didática, aplicações, pontos de prova/pegadinhas quando pertinentes, exemplos e resumo.
- Barra lateral no desktop e navegação compacta no mobile; progresso salvo a cada etapa, com retomada exata.
- Navegação anterior/próxima baseada no cronograma real e finalização de curso na última aula.

### 6. Dois vídeos por aula
- Selecionar exatamente dois vídeos validados para o mesmo assunto e vinculá-los à aula: explicação principal e aprofundamento/revisão.
- Persistir relevância, papel editorial e progresso individual.
- Se não houver dois vídeos confiáveis, exibir estado honesto e uma ação de nova busca; não inserir conteúdo de outro tema nem travar a aula.
- Contabilizar vídeos assistidos no curso e refletir o resultado na central e no Dashboard.

### 7. Exercícios e correção
- Na fixação da aula, gerar apenas múltipla escolha com exatamente cinco alternativas A–E e uma única correta.
- Aplicar contexto obrigatório de curso, disciplina, assunto, subassunto, nível e aula antes de persistir cada questão.
- Fortalecer o validador existente para rejeitar mistura de disciplina, alternativas duplicadas, ausência de resposta única e questão fora do conteúdo ensinado; regenerar somente a questão inválida.
- Ocultar gabarito até a resposta; depois mostrar acerto/erro, alternativa correta, explicação e justificativa.
- Registrar resposta, tentativa, tempo, dificuldade percebida, contexto, acerto, erro e aproveitamento usando as estruturas existentes.

### 8. Feedback e conclusão
- Adicionar avaliação da aula de 0 a 5 estrelas e comentário opcional, com uma avaliação por usuário/aula atualizável.
- Concluir a aula somente pelo fluxo real; atualizar aula, item do plano, domínio, revisão, curso, Dashboard e próxima recomendação de forma idempotente.
- Mostrar resultado, progresso atualizado e ações “Aula anterior”, “Próxima aula” ou “Finalizar curso”.

## Dados e segurança
- Migração aditiva: campos de capa e metadados visuais em `edu_journeys`; papel/relevância nos vídeos; ordem e progresso de aula quando necessário; nova tabela `edu_lesson_feedback` com `user_id`, `lesson_id`, nota, comentário e timestamps.
- Todas as novas tabelas/colunas terão índices adequados, permissões explícitas, RLS por proprietário e acesso de serviço; o gabarito continuará invisível ao navegador.
- Ampliar o tempo real para progresso de vídeo, domínio, respostas e feedback, mantendo todas as escritas autenticadas no servidor.
- Adicionar validações de transição para impedir regressão de aula concluída e estados inválidos, sem quebrar registros antigos.

## Arquitetura técnica
- Fonte de verdade visual: ampliar `centralView` e `educationSummary`; Dashboard e Assistente continuarão consumindo os mesmos dados.
- Fonte pedagógica: manter `pedagogy.ts`, `central.ts`, `brains.server.ts` e `orchestrator.server.ts`; evoluir essas funções, sem motor paralelo.
- Interface: decompor `AulasWorkspace` em componentes pequenos para lista de cursos, capa, dashboard do curso, cronograma e player de aula; reaproveitar os controles existentes.
- Capas: rota de servidor autenticada para geração e persistência com `openai/gpt-image-2.5-sunburst`, tratamento correto de 400/401/402/403/404/429/5xx e sem fallback silencioso.
- Idempotência: uma chave por curso/versão visual para capas e chaves existentes para aulas, atividades e conclusão.

## Verificação obrigatória
- Testes unitários para duração, distribuição da jornada, uma aula por assunto, pré-requisitos, recomendação, cálculo de progresso e capa distinta por curso.
- Testes de questões: cinco alternativas únicas A–E, uma correta, gabarito oculto, contexto correto e rejeição de mistura disciplinar.
- Testes de permissões e isolamento entre usuários, persistência, idempotência e transições de estado.
- Jornada real autenticada: criar ao menos dois cursos de temas diferentes, gerar capas diferentes e coerentes, escolher duração, abrir aula, verificar dois vídeos, responder exercício, enviar avaliação, concluir, navegar anterior/próxima e confirmar atualização no curso, Dashboard e Assistente.
- Revisão visual em desktop, tablet e mobile comparando hierarquia, proporções, densidade e navegação com a referência; validar foco, teclado, contraste, loading, vazio, erro e ausência de overflow.
- Só considerar concluído após build sem erros e fluxo ponta a ponta persistido no banco.
