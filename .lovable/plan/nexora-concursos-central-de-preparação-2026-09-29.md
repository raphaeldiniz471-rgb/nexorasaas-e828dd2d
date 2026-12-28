# Nexora Concursos — Central de Preparação

Evolução do sistema educacional existente (edu_*, Aulas dentro do Assistente, `/estudos/$id`), sem módulo paralelo. Entrega em 4 fases dentro da mesma execução; cada fase termina testada.

## Fase 1 — Catálogo de concursos e estrutura do curso
- Categorias (Segurança Pública, Administrativo) e cursos por cargo, extensíveis por dados, não por código.
- Curso de concurso reutiliza `edu_journeys` (regra do projeto) ligado a um catálogo: categoria → curso → disciplinas → módulos → aulas.
- Página principal "Central de Estudos": concurso selecionado, progresso, sequência, questões, acerto, tempo; catálogo por categoria com capa, disciplinas, nº de aulas/questões e "Continuar estudando".
- Dentro do curso: aba Curso lista disciplinas; cada disciplina abre trilha (visão geral, módulos, aulas, questões, revisão, desempenho).
- Aulas com 9 blocos pedagógicos (introdução → fixação), gerados pelo motor pedagógico existente.

## Fase 2 — Banco de questões com procedência
- Cada questão: enunciado, alternativas, gabarito (protegido no servidor), explicação, disciplina, assunto, dificuldade, e origem: REAL / ADAPTADA / NEXORA.
- REAL exige fonte verificável (banca, concurso, ano, cargo, link); sem fonte, o servidor rejeita a marcação como real.
- Questões geradas sempre com selo "Questão gerada pela Nexora", gabarito e justificativa.
- Tela "Questão 01/20" → Responder → acerto/erro, correta, motivo, conceito; tudo gravado no histórico.

## Fase 3 — Desempenho, domínio, erros, revisão, simulados
- Métricas por disciplina, assunto, dificuldade e concurso, calculadas das respostas reais.
- Domínio granular por assunto (forte / médio / dificuldade / revisar).
- "Treinar meus erros": sessão com os assuntos mais errados, sugerindo revisão antes.
- Revisão espaçada com intervalo ajustado pelo desempenho.
- Simulado personalizado (concurso, disciplina, quantidade, dificuldade) e "Prova anterior" só quando houver prova com origem validada; modo prova real preserva ordem, quantidade e tempo.
- Gamificação discreta: XP, níveis, sequência, metas, conquistas.

## Fase 4 — Plano, edital, legislação e professor IA
- Plano dinâmico (concurso, data da prova, horas/dias, nível) que reprioriza pelo domínio.
- "Estude pelo edital": colar/enviar texto → disciplinas e assuntos → curso e plano, com vínculo a trechos do edital.
- Legislação: fonte, versão, data de atualização; marcação "potencialmente desatualizado" ligando aulas, questões e simulados afetados; revisão pelo administrador.
- Professor IA dentro do curso usando histórico real (explicar, simplificar, explicar questão, por que errei, criar exercícios, revisar, plano), coordenado pelo cérebro educacional existente para evitar respostas conflitantes.

## Regras absolutas
Nunca inventar banca, ano, concurso ou fonte; real/adaptada/gerada sempre visível; conteúdo jurídico com fonte e controle de versão; ensinar antes de testar; recomendações só com dados reais. Não serão pré-carregadas questões "reais" sem fonte verificável — o banco começa com questões Nexora identificadas e estrutura pronta para importar provas reais.

## Detalhes técnicos
- Tabelas novas somente onde não há equivalente: `edu_exam_catalog` (categorias/cursos), `edu_course_subjects`, `edu_question_sources`, `edu_exam_papers` + `edu_exam_paper_questions`, `edu_legal_sources`, `edu_content_versions`, `edu_content_flags`, `edu_gamification`. Reuso de `edu_journeys`, `edu_lessons`, `edu_questions`, `edu_question_keys`, `edu_answers`, `edu_mastery`, `edu_reviews`, `edu_assessments`, `edu_plan_items`, `edu_sources`.
- Colunas aditivas em `edu_questions`: `origin` (real|adaptada|nexora), `banca`, `ano`, `cargo`, `concurso`, `topic`; gatilho impede `origin='real'` sem fonte.
- RLS: catálogo e conteúdo leitura pública autenticada; respostas/progresso/planos por `auth.uid()`; escrita de conteúdo e flags só `has_role(admin)`. Gabarito continua sem acesso do navegador.
- Lógica em `src/lib/education/*` (engine, central, pedagogy) e server functions em `aulas.server.ts`/`orchestrator.server.ts`; UI em `aulas-workspace.tsx` e `estudos.$id.tsx`.
- Testes: vitest dos cálculos (domínio, revisão, plano, procedência) + Playwright autenticado desktop/celular percorrendo curso → disciplina → aula → questão → erro → revisão → simulado → resultado.
