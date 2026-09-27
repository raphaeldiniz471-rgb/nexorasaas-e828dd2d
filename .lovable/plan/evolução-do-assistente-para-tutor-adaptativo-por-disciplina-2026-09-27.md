# Evolução do Assistente para tutor adaptativo por disciplina

## Objetivo

Evoluir o motor educacional atual — sem criar outro sistema — para que aulas, exercícios, correções, revisões, simulados e materiais sejam determinados por matéria, tema, subtema, objetivo, avaliação, domínio medido, erros e preferências reais do aluno.

## Diagnóstico confirmado

- O fluxo existente já conecta Assistente → motor de intenção educacional → orquestrador → Aulas → tabelas `edu_*`, com ações protegidas no servidor.
- A memória atual já registra jornadas, currículo, tentativas, respostas, domínio, dificuldades, revisões, perfil e contexto da conversa.
- A geração atual ainda é majoritariamente genérica: aulas usam a mesma sequência para qualquer matéria; questões não matemáticas são sobretudo lacunas/V ou F extraídas do texto; Matemática cobre apenas poucos temas.
- Ao salvar questões, o campo de matéria recebe hoje o próprio tópico, reduzindo a precisão da correção por área.
- Erros são usados principalmente como acerto/erro agregado por tópico; ainda não há taxonomia persistida de erro conceitual, interpretação, cálculo, fórmula, unidade, procedimento, atenção ou resposta incompleta.
- O nível é atualizado por domínio percentual, mas ainda não produz uma classificação dinâmica explícita por tema nem uma dificuldade de próxima questão suficientemente granular.
- O fluxo de novo estudo força matéria e dificuldade mesmo quando a mensagem já contém contexto suficiente; isso será corrigido para perguntar somente o dado indispensável.
- A segurança existente será preservada: cliente apenas lê dados próprios, escritas educacionais ficam no servidor, respostas são bloqueadas após envio e o gabarito continua inacessível ao navegador.

## Implementação

### 1. Contrato pedagógico único

- Criar, dentro de `src/lib/education/`, um contrato interno normalizado com: matéria, tema, subtema, objetivo, nível declarado e medido, modalidade da atividade, exame/concurso, estilo de avaliação, preferência de aprendizagem, evidências de domínio e lacunas.
- Fazer o motor de intenção preencher esse contrato com a mensagem atual, contexto da sessão, jornada ativa e memória persistida.
- Perguntar uma coisa por vez somente quando faltar um dado sem o qual a ação ficaria ambígua; “exercícios” e “continue” devem herdar o tema ativo.
- Atualizar o contexto ativo quando o usuário troca de matéria ou tema, impedindo vazamento do tema anterior.

### 2. Pedagogia específica por matéria

- Evoluir o Teacher Brain existente com estratégias próprias para Matemática, Química, Física, Português (gramática, interpretação e literatura), História, Geografia, Biologia, Redação e Idiomas.
- Cada estratégia definirá ordem didática, tipos de exemplo, habilidades avaliadas, progressão, intervenção após erro e técnicas de memória adequadas.
- Preservar pesquisa, fontes e validação atuais; quando não houver evidência suficiente, informar a limitação sem fabricar conteúdo.
- Tratar reforço (“não entendi”) como nova abordagem baseada na lacuna: simplificação, exemplo alternativo, pré-requisito e nova verificação.

### 3. Questões e avaliações coerentes com o conteúdo

- Evoluir o Assessment Brain existente para gerar questões por disciplina/tema/subtema e objetivo, em vez de um gerador genérico.
- Adicionar formatos adequados: cálculo e resolução de problemas; balanceamento/estequiometria e processos científicos; interpretação com texto-base; relações históricas e espaciais; processos biológicos; redação por critérios; leitura, escrita e vocabulário por nível.
- Distribuir exercícios em progressão simples → intermediário → contextualizado → avançado, ajustada ao domínio real.
- Montar provas e simulados por blueprint persistido com matérias, temas, dificuldade, quantidade, objetivo, exame e histórico de erros; nunca rotular uma questão como oficial sem fonte.
- Validar antes de salvar: escopo, gabarito, alternativas, fórmula/cálculo quando verificável, nível, objetivo e aderência ao estilo solicitado.

### 4. Correção aberta e taxonomia de erros

- Evoluir a correção existente para devolver, por resposta: acertos, incorreções, partes incompletas, conceito aplicado, conceito ausente, orientação de melhoria e resposta-modelo quando apropriada.
- Classificar erros com evidência: conceitual, interpretação, cálculo, atenção, fórmula, unidade, procedimento, pré-requisito, incompleta ou justificativa insuficiente.
- Aplicar rubricas específicas por área, inclusive critérios informados para ENEM, vestibular, escola ou concurso quando houver base registrada.
- Manter o mecanismo de revisão humana para correções de baixa confiança.

### 5. Memória e adaptação contínua

- Ampliar de forma aditiva as estruturas `edu_*` existentes para guardar contrato pedagógico, classificação/evidência de erros, nível estimado por tema, dificuldade aplicada, preferência inferida e próxima intervenção; sem duplicar tabelas que já cumprem a função.
- Atualizar domínio por evidência recente e histórica, sem tratar a classificação de nível como definitiva.
- Selecionar o próximo passo pelo ciclo: entender → classificar → ensinar → praticar → corrigir → diagnosticar → reforçar → reavaliar → avançar.
- Se houver lacuna fundamental, criar uma microintervenção no mesmo tópico antes de avançar; se houver domínio consistente, evitar repetição e elevar a complexidade gradualmente.
- Programar revisão por recuperação ativa/repetição espaçada e escolher a técnica de memorização conforme o tipo de conteúdo.

### 6. Integrações existentes

- Manter Aulas como ambiente operacional interno do Assistente e reutilizar as telas, funções e rotas atuais.
- Fazer apostilas, PDFs, slides, revisões e listas receberem o contrato e o conteúdo real da aula, incluindo objetivos, conceitos, exemplos, exercícios, erros e nível — preservando o pipeline editorial já existente.
- Manter o Capability Router antes da execução e da cobrança; ações cobradas continuarão usando reserva → execução → confirmação/estorno idempotente.
- Preservar vídeos, progresso, retomada, histórico, dashboard e eventos em tempo real.

### 7. Segurança e dados

- Aplicar uma migração aditiva com `GRANT`, RLS e índices adequados para toda extensão de dados.
- Manter gabaritos exclusivamente no servidor e ownership por usuário em toda leitura/escrita.
- Registrar eventos pedagógicos suficientes para auditar classificação, geração, correção, intervenção, mudança de nível e avanço.
- Não criar exemplos persistidos, notas ou progresso fictícios.

## Validação

- Testes unitários para identificação de matéria/tema/subtema, herança de contexto, troca de tema, perguntas mínimas e contrato pedagógico.
- Testes por disciplina cobrindo estrutura da aula, tipos de questão e proibição de mistura entre matérias/temas.
- Testes de correção para cada classe de erro, crédito parcial, unidade, fórmula, interpretação, discursiva e redação.
- Testes adaptativos: subir dificuldade após domínio, reduzir/reforçar após erros, bloquear avanço com pré-requisito fraco, resolver dificuldade e agendar revisão.
- Regressão de segurança: gabarito oculto, tentativa bloqueada, ownership, RLS e operações somente no servidor.
- Fluxo completo autenticado no aplicativo com pelo menos: Matemática, Química, Interpretação de Texto, História e Redação; em cada caso criar aula, responder certo/errado, conferir diagnóstico, intervenção, memória, revisão e retomada após recarregar.
- Validar também “me passe exercícios” usando o tema ativo e mudança imediata de conteúdo ao trocar de matéria.
