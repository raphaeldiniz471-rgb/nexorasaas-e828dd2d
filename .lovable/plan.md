# Ambiente interno profissional de cada curso

## Objetivo

Ao clicar em **Entrar no curso** ou **Continuar aula**, abrir o curso em `/estudos/$id` com a organização visual da referência, adaptada à Nexora e aos dados reais do aluno. **Meus Cursos** continuará mostrando apenas os cursos.

## Estrutura visual

- Criar um layout interno de curso com:
  - navegação lateral: **Curso, Aulas, Exercícios, Simulados, Meu Progresso, Mapa de Domínio e IA Assistente**;
  - cabeçalho com capa licenciada já persistida, nome, descrição, duração, total de aulas, progresso e ação principal;
  - conteúdo central organizado em painéis compactos, linhas de cronograma e indicadores, seguindo hierarquia, proporções e densidade da imagem;
  - navegação móvel equivalente, sem perder nenhuma área ou ação.
- Manter a identidade visual e os componentes da Nexora; a imagem será referência de estrutura, não será incorporada nem copiada literalmente.

## Áreas do curso

### Curso
- Visão geral com aulas concluídas, vídeos assistidos, exercícios realizados, acertos, progresso circular e próxima ação.
- Cronograma do curso em linhas por dia, com estado real: concluído, continuar, disponível ou bloqueado.
- Retomada exata da aula, exercício ou simulado em andamento.

### Aulas
- Organizar módulos e aulas do currículo existente.
- Mostrar progresso e estado individual, mantendo o player atual com etapas pedagógicas, vídeos e posição salva.
- Ao concluir uma aula, oferecer automaticamente novos exercícios vinculados ao assunto e ao conteúdo daquela aula.

### Exercícios
- Listar tentativas e resultados do curso por módulo, assunto e aula.
- Gerar exercícios somente com o contexto pedagógico da aula selecionada, usando dificuldade e lacunas reais do aluno.
- Manter respostas bloqueadas após o envio, correção, feedback e remediação já existentes.

### Simulados
- Permitir no máximo **3 simulados por curso de 30 dias**.
- Liberar um simulado a cada 10 dias do curso: dias 10, 20 e 30; antes disso, mostrar a data de liberação.
- Validar limite, janela e propriedade no backend, com idempotência para impedir duplicação por cliques simultâneos.
- Usar as matérias já estudadas e atualizar domínio, recomendações e progresso após a correção.

### Meu Progresso
- Exibir percentual concluído, aulas, vídeos, exercícios, simulados, acertos, evolução e sequência de estudo.
- Calcular tudo a partir dos registros reais do curso, sem métricas decorativas ou dados simulados.

### Mapa de Domínio
- Permitir ao aluno marcar, por assunto, **domino bem**, **estou aprendendo** ou **tenho dificuldade**.
- Combinar essa autoavaliação com resultados objetivos já armazenados em `edu_mastery`.
- Recalcular a próxima ação e adaptar dificuldade, exemplos, reforços e revisões futuras sem misturar disciplinas.

### IA Assistente
- Incorporar o Assistente existente dentro do curso, já contextualizado com curso, matéria, progresso, domínio e posição atual.
- Restringir suas respostas ao curso aberto; pedidos fora do escopo serão explicados ou encaminhados ao Assistente geral.
- Permitir ajustes seguros por linguagem natural — ritmo, dificuldade, estilo de explicação, prioridade e cronograma — salvando preferências no curso e recalculando o plano automaticamente.
- Reutilizar o transporte, memória, roteador de capacidades e renderização de mensagens existentes, sem criar outro assistente.

## Dados, segurança e integração

- Reutilizar `edu_journeys`, currículo, plano, aulas, vídeos, avaliações, tentativas e `edu_mastery` como fontes únicas.
- Expandir somente o necessário para registrar autoavaliações, preferências e operações idempotentes; sem tabelas ou motores paralelos.
- Todas as leituras e alterações continuarão autenticadas, limitadas ao proprietário e protegidas pelas regras existentes.
- Manter integração em tempo real com Aulas, Dashboard e Assistente.

## Validação

- Testes das regras de liberação dos três simulados, inclusive cliques concorrentes e cursos com duração diferente.
- Testes de exercícios vinculados à aula e adaptação após erro ou autoavaliação.
- Jornada autenticada completa: entrar no curso, navegar pelas sete áreas, retomar aula, concluir, fazer exercícios, atualizar domínio e conversar com o Assistente do curso.
- Conferência visual em desktop e celular contra a referência, além de estados de carregamento, vazio, erro, bloqueio e curso concluído.
- Verificação final de compilação, testes educacionais, acessibilidade básica e ausência de erros no navegador.
