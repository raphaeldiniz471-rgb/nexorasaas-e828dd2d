# Reestruturar Aulas: Meus Cursos e Curso Aberto

## Objetivo
Separar definitivamente a biblioteca de cursos do ambiente interno de cada curso, preservando cursos, aulas, progresso, exercícios, materiais, histórico e integrações existentes.

## Estado atual confirmado
- A área `AulasWorkspace` mistura, na mesma tela, seletor de cursos, capa, progresso, abas, cronograma, aulas, materiais e desempenho.
- A rota existente do curso (`/estudos/$id`) já carrega uma jornada específica e restaura a etapa salva de uma aula pelo progresso persistido.
- A fonte atual já fornece cursos, capa, progresso, currículo, atividades, aulas em andamento, revisões, materiais e recomendação da próxima ação; será ampliada apenas para resumir a continuidade de cada curso na biblioteca.

## Implementação

### 1. Página principal “Meus Cursos”
- Transformar a tela principal de Aulas, inclusive quando aberta dentro do Assistente, em uma biblioteca limpa de cursos.
- Cada cartão mostrará somente capa licenciada, nome, área/matéria, progresso, percentual, próxima atividade, última posição e o botão contextual “Continuar aula” ou “Continuar curso”.
- Remover dessa página qualquer lista de aulas, módulos, exercícios, revisões, materiais ou cronograma detalhado.
- Manter criação de primeiro curso, estados de carregamento, vazio e erro.

### 2. Continuidade real
- Ampliar o resumo dos cursos para identificar, por curso, aula ou atividade em andamento, etapa salva e próxima recomendação.
- Se existir aula em andamento, “Continuar aula” abrirá diretamente essa aula; a própria aula retomará a etapa persistida.
- Sem aula em andamento, o botão abrirá o ambiente interno do curso, onde a próxima ação real continuará disponível.
- Nenhuma ação reiniciará curso ou aula automaticamente.

### 3. Ambiente interno do curso
- Manter a rota existente de jornada como ambiente interno, sem criar sistema paralelo.
- Quando nenhum conteúdo individual estiver aberto, exibir somente as quatro áreas do curso: **Visão geral**, **Aulas**, **Materiais** e **Exercícios**.
- Preservar as telas atuais de aula e tentativa dentro dessa mesma rota, incluindo progresso, vídeos, respostas, correção, pausa, materiais e conclusão.
- Ajustar breadcrumb e retornos para distinguir claramente “Meus Cursos”, “Curso aberto” e “Aula/atividade”.

### 4. Organização do conteúdo interno
- **Visão geral:** progresso, desempenho, disciplinas, evolução, pontos fortes, reforços, próxima atividade, cronograma e sequência recomendada.
- **Aulas:** agrupar o plano real por disciplina/módulo e ordenar aulas, exercícios e revisões com estados concluída, atual, disponível e bloqueada.
- **Materiais:** PDFs, apostilas, slides e materiais Nexora vinculados ao curso.
- **Exercícios:** atividades, revisões e simulados do curso, com assunto, módulo, desempenho e retomada quando já iniciados.
- Reaproveitar as consultas, funções e componentes atuais; apenas redistribuir a apresentação.

### 5. Integrações preservadas
- Manter Aulas como capacidade interna do Assistente e conservar `/aulas` por compatibilidade.
- Manter Dashboard, atualização em tempo real, Credit Engine, geração de materiais, capas licenciadas, autorização e isolamento por usuário.
- Não criar dados fictícios, tabelas duplicadas ou uma segunda lógica de progresso.

## Detalhes técnicos
- Dividir o componente atual em uma biblioteca de cursos e uma visão interna reutilizável do curso.
- Usar `edu_journeys`, currículo, itens do plano, aulas, tentativas e documentos existentes como fonte única.
- Derivar módulos da hierarquia curricular já persistida, sem novo modelo de dados.
- Preservar a rota `/estudos/$id` para curso/aula e os parâmetros existentes de aula e tentativa.
- Atualizar metadados da rota principal para “Meus Cursos” e manter metadados próprios do ambiente interno.

## Validação
- Confirmar que “Meus Cursos” nunca renderiza aulas, módulos, cronograma ou materiais individuais.
- Testar curso com aula em andamento: cartão → aula correta → mesma etapa salva.
- Testar curso sem aula em andamento: cartão → ambiente interno → próxima ação correta.
- Testar as quatro áreas internas com dados reais e ações existentes.
- Verificar retorno para “Meus Cursos”, atualização em tempo real, desktop e celular.
- Executar testes educacionais focados e conferir compilação, erros de tela e navegação autenticada.
