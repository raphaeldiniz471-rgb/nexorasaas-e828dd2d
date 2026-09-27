# Reconstrução da aba Aulas — Central de Aprendizagem

A aba Aulas (dentro do Assistente, e em `/aulas`) deixa de ser uma lista com 7 abas e vira uma central única, guiada pela próxima ação. Os dados que já existem (planos, disciplinas, aulas, questões, respostas, revisões e domínio por assunto) continuam sendo usados. Nada é apagado, e nenhuma aba nova é criada.

## O que você vai ver

```text
AULAS
[Objetivo atual: Concurso Guarda Municipal · 32% · 8/30 dias · sequência 5]
CONTINUAR ESTUDANDO -> Direitos Fundamentais · Dir. Constitucional · Aula 03 · 12 min [Continuar]
HOJE      ✓ Aula   → Exercícios   → Revisão   ○ Simulado (com estado real)
PLANO     cronograma por dia, cada item clicável; troca entre planos
DISCIPLINAS  barra de % por disciplina do plano (geradas conforme o objetivo)
MATERIAIS   Aulas · Exercícios · Simulados · Apostilas · Revisões · Resumos (filtrados pelo plano)
DESEMPENHO  geral, por disciplina e por assunto, pontos fortes e assuntos que precisam de reforço
```

- **Sem plano:** a tela mostra "Seu plano de estudos começa aqui" e um botão "Criar plano de estudos". O botão usa o mesmo caminho que o Assistente já usa.
- **No celular**, a ordem é: próxima atividade, progresso, hoje, plano e disciplinas. As seções mais longas ficam recolhidas.
- **Navegação:** Aulas → Plano → Disciplina → Assunto → Aula/Exercícios → Resultado → Revisão. Uma trilha no topo mostra onde você está e permite voltar sem perder o contexto.
- **Nova ordem da aula:** Objetivo → Conceito → Entenda → Exemplo → Ponto de prova → Fixação → Resultado → Próxima etapa. Essa ordem muda conforme o objetivo e a matéria, por exemplo ENEM Matemática, Concurso Direito ou Português.
- Todas as seções mostram um esqueleto enquanto carregam. Se estiverem vazias, explicam o motivo e oferecem uma ação. Se der erro, aparece o botão "Tentar novamente".

## Regras pedagógicas

1. **Contexto obrigatório:** objetivo → tipo de preparação → área → disciplina → assunto → subassunto → nível → tipo de atividade. Sem objetivo, disciplina e assunto, nada é gerado: o sistema pergunta só o que falta.
2. **Não misturar disciplinas:** questões e revisões ficam presas ao assunto e à disciplina da atividade. Um validador descarta qualquer questão cujo assunto não corresponda e gera outra no lugar.
3. **Disciplinas por objetivo:** ENEM usa as 4 áreas. Guarda Municipal usa Português, Raciocínio Lógico, Informática, Direito Constitucional, Direito Administrativo e Legislação. Outros concursos, Escola, Faculdade e Aprendizado livre têm conjuntos e prioridades próprios.
4. **Recomendação da próxima atividade:** considera o que você já estudou, a última atividade, o desempenho, as dificuldades, o cronograma, a prioridade, o tempo desde a última revisão e o objetivo. Não é simplesmente a última aula criada.
5. **"Precisa de reforço" com base em dados suficientes:** só depois de pelo menos 4 questões no assunto. O cálculo leva em conta a taxa de acerto, a dificuldade das questões, os erros repetidos e o tempo sem revisar.
   - Quando você domina o assunto, o sistema aumenta a dificuldade ou avança para o próximo subassunto.
   - Quando você erra repetidamente, recebe nova explicação, reforço, revisão e uma reavaliação.
6. **Revisão por repetição espaçada:** usa o sistema que já existe no domínio por assunto. Cada revisão guarda o conteúdo, a data, o desempenho, a próxima data, a quantidade de revisões e a dificuldade.

## Detalhes técnicos

**Reaproveitamento (sem arquitetura paralela):**
- Tabelas reutilizadas:
  - `edu_journeys` (plano/objetivo)
  - `edu_curriculum_nodes` (disciplina, assunto e subassunto, via `parent_id`/`kind`)
  - `edu_plan_items` (cronograma)
  - `edu_lessons`
  - `edu_questions` (já tem subject/topic/subtopic/difficulty)
  - `edu_attempts`/`edu_answers`
  - `edu_mastery` (repetição espaçada e domínio)
  - `edu_reviews`
- Mantidos: `aulas.server.ts`, `education.functions.ts`, `pedagogy.ts` e `grading.ts`, além do canal de tempo real já existente.
- `AulasWorkspace` é reescrito por dentro. A rota `/aulas` e a visão interna do Assistente continuam iguais.

**Banco (migração apenas aditiva, com GRANT e RLS):**
- `edu_plan_items`: novas colunas `state` (not_started, in_progress, completed, review, needs_reinforcement, recommended, overdue, blocked; padrão not_started), `context jsonb` e `completed_at`. Os dados atuais são preenchidos a partir de `status`.
- `edu_answers`: novas colunas `time_ms`, `perceived_difficulty` e `context jsonb`.
- `edu_reviews`: nova coluna `review_count`.
- `edu_journeys`: novas colunas `prep_type` e `area`.
- Índices em (user_id, journey_id, day) e (user_id, node_id).
- Adiciono as tabelas ao Realtime onde ainda não estiverem.

**Servidor (em `aulas.server.ts`, com novas funções seguras em `education.functions.ts`):**
- `centralView(userId, journeyId?)`: uma única consulta agregada que devolve a visão geral, o plano, a recomendação, o dia de hoje, o progresso por disciplina, a contagem de materiais e o desempenho.
- `planDetail(journeyId)`: cronograma paginado por dia.
- `subjectDetail(nodeId)`: assuntos, aulas, exercícios e revisões da disciplina.
- `setItemState(itemId, state)`: atualiza o estado da atividade.
- `recommendNext(userId, journeyId)`: função pura em `engine.ts`, com testes.
- `weakTopics(...)`: função pura com limite mínimo de dados, com testes.
- `buildActivityContext(node)`: monta o contexto completo subindo pela árvore de disciplina e assunto. É obrigatório antes de gerar aula, exercício, revisão ou simulado.
- `assertSameSubject`: validador que impede mistura de disciplinas nas questões geradas.
- `disciplinesForGoal(goal, exam)`: novo em `pedagogy.ts`.
- `lessonSections(context)`: novo em `pedagogy.ts`, define a ordem das seções da aula conforme o contexto.
- Todas as funções seguras passam pela verificação do usuário conectado e pelo RLS. A propriedade é checada em toda a cadeia: plano → disciplina → assunto → aula → questão → resposta.

**Dashboard e Assistente:**
- O Dashboard passa a ler os mesmos números pela função de resumo compartilhada: tempo estudado, aulas concluídas, taxa de acerto e sequência.
- `intents.server.ts` passa a injetar um resumo educacional (objetivo, plano, próxima atividade, pontos fracos e pendências) vindo de `centralView`. Assim, "continuar estudando" usa dados reais.

**Tela da aula (`estudos.$id.tsx`):**
- As seções seguem `lessonSections`.
- A fixação usa apenas questões ligadas ao assunto da aula.
- O bloco Resultado mostra acertos, erros, dificuldade e a próxima etapa (revisão ou próxima aula).

**Verificação:**
- Checagem de tipos e testes unitários do motor de recomendação, dos pontos fracos, do validador de disciplina e do mapa de disciplinas por objetivo.
- Teste no app com sua conta, no computador e no celular:
  - tela vazia;
  - criar "Guarda Municipal";
  - abrir uma aula;
  - responder a fixação;
  - conferir que o progresso, o dia de hoje e o Dashboard atualizam sem recarregar.

**Riscos:**
- O banco pode estar pausado na hospedagem, o que impede o teste no app.
- A qualidade do conteúdo jurídico depende das fontes disponíveis. Se não houver fonte suficiente, o sistema avisa em vez de inventar conteúdo.
