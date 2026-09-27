# Evolução do Assistente Nexora como cérebro operacional

Evoluir o Assistente atual (Router de capacidades + motor educacional + documentos + Aulas) sem reconstruir, sem remover funções e sem motores paralelos.

## O que o usuário vai perceber

1. Fala natural vira ação real: estudar, preparar-se para concurso/ENEM, criar PDF/apostila, simulado, revisar erros, criar tarefa — mesmo estando em outra tela.
2. Execução visível no chat: passos reais com marca de concluído ("Objetivo identificado", "Diagnóstico preparado", "Plano criado") e um botão para a próxima ação.
3. Nenhum código técnico na tela: estados como "Aula em andamento", "Preparando sua avaliação inicial", "Criando seu material", "Revisão programada".
4. Diagnóstico antes do plano quando o nível é desconhecido; resultado por tema (domínio parcial, dificuldade, bom domínio) alimenta o plano.
5. Plano em árvore: Objetivo → Matéria → Tema → Subtema → Aula → Exercícios → Revisão → Simulado (nunca "Matemática — 0 min").
6. Aulas com estrutura fixa (objetivo, pré-requisitos, explicação, versão simplificada, exemplo, verificação, exercícios, resumo, próxima etapa) e reexplicação em camadas quando o aluno não entende.
7. Exercícios em escada (básico → intermediário → avançado); ao errar: explica o erro, reensina, gera questão semelhante e atualiza dificuldade.
8. Correção aberta estruturada: o que acertou, o que faltou, onde errou, como melhorar, resposta esperada, nova questão.
9. Revisão espaçada automática e simulados (matéria, tema, concurso, ENEM, misto) com nota, tempo, pontos fortes/fracos e recomendação.
10. "Crie um PDF..." sempre usa o sistema de documentos existente; imagens relevantes com legenda e proporção preservada; arquivo entregue no chat e registrado no histórico.
11. "Continuar matemática" retoma o estudo ativo de onde parou.
12. Dashboard e histórico atualizam em tempo real: estudos criados, minutos, exercícios/acertos, documentos, créditos, tarefas, projetos.
13. Falhas: tentativa automática de recuperação, mensagem clara e humana, sem duplicar o que já foi feito.

## Etapas

1. Contrato de intenção: estender o resultado do Router com goal, domain, exam, subject/topic/subtopic, level, urgency/deadline, requested_output, required_tool, next_action, persist_data. Parser determinístico para concursos (Guarda Municipal etc.), prazos ("sexta-feira"), quantidades ("10 exercícios"), "com imagens".
2. Orquestrador de fluxos: sequência de passos por intenção (ex.: concurso → checar plano existente → criar/reutilizar → diagnóstico → corrigir → plano → primeira aula), cada passo idempotente e registrado.
3. Camada de rótulos humanizados: mapa único estado interno → texto amigável, aplicado a toda mensagem/estado exibido; varredura para remover qualquer código técnico que vaze hoje.
4. Educação: diagnóstico multinível, árvore de tópicos por objetivo (via `pedagogy.ts`), estrutura de aula, reexplicação em camadas, escada de exercícios, remediação pós-erro, correção aberta estruturada, SRS e simulados alimentando o plano.
5. Documentos: roteamento garantido de pedidos de PDF/apostila ao pipeline existente, imagens com legenda/atribuição, entrega no chat, registro no histórico. Corrigir a ausência de cobrança pelo Credit Engine nos fluxos de documento (hoje passam sem operação de crédito), sem cobrança dupla.
6. Ações cross-módulo: tarefas/agenda e projetos executados a partir do Assistente quando a ferramenta existe; caso contrário, explicação clara e alternativa.
7. Memória operacional: objetivo, plano, matéria/tema ativos, progresso, dificuldades, documentos e pendências, usados para retomar.
8. Execução visual + loading por etapa real no chat, com botão de próxima ação.
9. Atividade/histórico e Dashboard em tempo real a partir do banco.
10. Observabilidade interna (intenção, ferramenta, duração, sucesso/falha, recuperação), só no backend.
11. Validação: os 6 testes de aceite em sessão autenticada real, mais testes unitários de intenção, idempotência e rótulos.

## Detalhes técnicos

- Reutilizar: `src/lib/capabilities/registry.ts` (Router), `src/lib/education/*` (intent engine, orchestrator, brains, engine, grading, `pedagogy.ts`, `aulas.server.ts`), pipeline de documentos existente, Credit Engine, tabelas `edu_*`, `assistant_activity`, `assistant_turn_logs`, `capability_router_events`.
- Novo módulo pequeno `src/lib/assistant/humanize.ts` (rótulos) e `src/lib/assistant/flows/*` (definições de fluxo sobre as capacidades existentes); nada de segundo motor.
- Idempotência: chave determinística por usuário+intenção+alvo (ex.: plano por objetivo, documento por pedido) verificada antes de inserir; reaproveitar `credit_operation_id` nos créditos.
- Banco: migrações apenas aditivas (colunas opcionais de estado/etapa em fluxos e activity; tabela de execuções de fluxo se `assistant_activity` não bastar), com GRANT + RLS por dono; escrita via funções de servidor autenticadas.
- Realtime: Dashboard assina activity/progresso do próprio usuário; invalidação de consultas após cada passo.
- Riscos conhecidos: pausa do backend na hospedagem pode bloquear o teste de ponta a ponta; conteúdo de aula ainda raso quando depende de trechos de enciclopédia — melhorar montagem com exemplos por matéria sem inventar fatos.
