# Ajuste final de Cursos e Aulas conforme a referência

## Objetivo
Reorganizar a experiência existente para reproduzir a mesma hierarquia, proporções e fluxo da imagem anexada, sem criar páginas paralelas ou dados simulados. O conteúdo, progresso, bloqueios e ações continuarão vindo do sistema educacional real da Nexora.

## Diferenças confirmadas
- A tela atual apresenta biblioteca, curso, próxima ação, disciplinas e cronograma em uma única coluna longa; a referência prioriza um curso por vez, com capa ampla e progresso em painel lateral.
- O cronograma atual agrupa atividades por data; a referência usa uma linha por dia, com estado, duração, descrição curta e ação no extremo direito.
- A aula atual permanece em uma coluna central; a referência usa três áreas: etapas à esquerda, conteúdo no centro e progresso/materiais à direita.
- Os vídeos já existem e são limitados a dois, mas ainda não ocupam o mesmo destaque visual da referência.
- A capa atual é gerada por imagem artificial; ela será substituída por busca licenciada automática, conforme escolhido.

## Implementação

### 1. Estrutura do curso igual à referência
- Manter Aulas dentro do Assistente e preservar as rotas atuais.
- Criar cabeçalho compacto com breadcrumb “Meus cursos → Curso atual”.
- Compor o topo em duas colunas: capa panorâmica com nome, área e descrição à esquerda; progresso, contagem, botão de continuidade e materiais à direita.
- Posicionar abaixo a navegação horizontal: Aulas, Visão geral, Materiais, Exercícios, Simulados e Meu desempenho.
- Fazer “Aulas” abrir o cronograma principal, enquanto as demais opções exibem os dados reais já disponíveis, sem duplicar conteúdo.
- Remover da primeira visão os blocos que hoje interrompem essa hierarquia; eles serão redistribuídos nas opções correspondentes.

### 2. Cronograma com a mesma organização
- Exibir “Cronograma de N dias” e filtro de estado no cabeçalho.
- Renderizar uma linha por dia com: ícone de estado, Dia NN, título, descrição do conteúdo, duração, etiqueta de estado e seta/ação.
- Destacar a atividade atual com contorno e ação principal; concluídas usam confirmação, futuras respeitam bloqueio real e atrasadas/revisões mantêm seus estados reais.
- Preservar retomada, conclusão, revisão, exercícios e simulados conectados às ações existentes.

### 3. Página da aula em três áreas
- Cabeçalho com breadcrumb, Dia X de N, título, disciplina, objetivo e botão “Voltar para o curso”.
- Stepper horizontal superior com Introdução, Vídeos, Conteúdo, Exemplos, Resumo, Exercícios e Feedback.
- Coluna esquerda fixa no desktop com as etapas e o progresso de cada uma.
- Área central para a etapa ativa; na etapa Vídeos, mostrar exatamente dois cartões grandes lado a lado, com papel editorial, duração, progresso e estado assistido.
- Coluna direita com progresso da aula e materiais derivados reais: PDF, mapa mental e slides quando disponíveis ou geráveis.
- No celular, converter as três áreas em sequência compacta: stepper rolável, conteúdo e painéis recolhíveis, sem perder nenhuma ação.

### 4. Capas licenciadas automáticas
- Reutilizar o banco de mídia e a busca licenciada já existentes, priorizando imagens horizontais coerentes com objetivo, disciplina e tema do curso.
- Registrar URL original, fonte, autor/licença e termo usado; armazenar uma cópia estável para evitar capa quebrada.
- Validar relevância e dimensões antes de aplicar; não aceitar marca d’água, imagem vertical, baixa resolução ou tema incompatível.
- Para cursos antigos ou capas inadequadas, oferecer nova busca sem alterar o curso ou seu progresso.
- Em caso de falha, mostrar estado honesto e permitir tentar novamente; nunca usar imagem aleatória silenciosamente.

### 5. Funcionamento e consistência
- Fazer as opções do curso, ações do cronograma, stepper, vídeos, exercícios, feedback e materiais refletirem estados persistidos.
- Manter cinco alternativas por exercício, gabarito oculto antes do envio e correção explicada após resposta.
- Sincronizar progresso do curso, aula, vídeos e exercícios com Assistente e Dashboard em tempo real.
- Preservar isolamento por usuário, permissões, histórico, créditos e dados já existentes.

## Detalhes técnicos
- Evoluir `AulasWorkspace` e a visualização de aula existente; não criar outro motor ou outra entidade de curso.
- Ampliar os metadados de capa da jornada para fonte, licença, autoria e consulta, por migração aditiva com permissões e isolamento.
- Reutilizar o serviço de mídia licenciado existente em vez da geração artificial atual.
- Manter `edu_journeys`, `centralView`, motor pedagógico, vídeos, avaliações e eventos como fontes únicas.

## Validação obrigatória
- Comparação visual lado a lado com a referência em desktop, tablet e celular: hierarquia, larguras, painéis, cronograma, cartões de vídeo e densidade.
- Jornada autenticada real: selecionar curso, continuar atividade atual, abrir aula, navegar pelas sete etapas, assistir/marcar dois vídeos, responder exercício, concluir, avaliar e voltar ao cronograma atualizado.
- Confirmar capa licenciada coerente, fonte registrada, persistência após recarregar e nova busca em falha.
- Validar teclado, foco, contraste, carregamento, vazio, erro, textos longos e ausência de sobreposição.
- Executar testes educacionais e confirmar a aplicação sem erros antes de concluir.
