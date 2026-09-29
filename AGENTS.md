
- Educação: src/lib/education/ (engine puro + brains + orchestrator); tabelas edu_* só leitura no cliente, gabarito em edu_question_keys sem acesso do navegador, lock por gatilho — impede manipulação de notas pelo frontend.
- Google sign-in só via `lovable.auth.signInWithOAuth("google")`; nunca `supabase.auth.signInWithOAuth` para Google — o fluxo direto gera redirect_uri_mismatch.
- Capacidades/roteamento: `src/lib/capabilities/registry.ts` é a fonte única; o Router roda antes do Assistente e do Criador de Projetos (antes de cobrar créditos) — evita regras de capacidade espalhadas.
- Aulas é uma capacidade interna do Assistente; a interface compartilhada preserva `/aulas` apenas por compatibilidade — evita navegação e motores educacionais paralelos.
- O contrato pedagógico e as estratégias por disciplina vivem em `src/lib/education/pedagogy.ts` e alimentam o motor existente — evita pedagogia duplicada entre Assistente, Aulas, avaliações e documentos.

- Central de Aulas: regras puras em `src/lib/education/central.ts` e visão agregada `centralView` em `aulas.server.ts` alimentam Aulas, Dashboard e Assistente — uma única fonte de progresso/recomendação.
- Cursos educacionais reutilizam `edu_journeys`; capas e avaliações ampliam essa jornada de forma aditiva — evita catálogo ou fluxo paralelo.
- Aulas separa biblioteca e curso: `/aulas` lista somente cursos; `/estudos/$id` concentra Curso, Aulas, Exercícios, Simulados, Progresso, Domínio e Assistente contextual — evita conteúdo individual ou inteligência paralela fora do curso.
- Simulados de curso usam slots idempotentes 1–3 liberados nos dias 10, 20 e 30; a restrição fica no servidor e no índice único — impede antecipação e duplicação concorrente.
- `/estudos/$id` usa menu vertical exclusivo, recolhível e sobreposto ao conteúdo; abre sempre em Curso, fecha ao escolher uma área e retorna ao Assistente no fim — preserva largura total e evita duplicar a navegação global.
- Concursos: catálogo (`edu_catalog_*`), banco compartilhado (`edu_bank_questions` + gabarito em `edu_bank_keys` só no servidor) e regras puras em `src/lib/education/concursos.ts`; origem "real" exige banca/concurso/ano/cargo/fonte via gatilho — impede questão inventada apresentada como oficial.
- Questões adaptadas são moldadas por `forgeVariants` (src/lib/education/concursos.ts) combinando itens reais do mesmo bloco, com `derived_key` idempotente e gabarito derivado do oficial — nada inventado, sem IA externa.
- Exercícios de aula/avaliação priorizam questões reais/adaptadas do banco (`bankQuestionsFor` em orchestrator.server.ts); materiais do curso (apostila, mapa mental, slides) e ≥4 vídeos YouTube são pré-gerados por curso (`courseMaterials`/`courseVideos` em aulas.server.ts) — evita exercícios de "completar palavra" e materiais gerados só no clique.
- Aulas v2: `composeLesson`/`validateLesson` (brains.server.ts) montam abertura→conceito→vídeo→aprofundamento→exemplos→como cai→atenção→vídeo→resumo→perguntas; aulas v1 abertas são recompostas; perguntas não repetem por jornada (enunciado+gabarito) — aula precisa ensinar, não só testar.
- Educação: sem diagnóstico inicial — a jornada vai direto de CURRICULUM_READY para PROFILE_CREATED→PLAN_READY; jornadas antigas paradas em DIAGNOSIS_* avançam sozinhas via ensurePlanReady no orchestrator — o nível do aluno é medido pelos resultados reais, não por prova de entrada.
