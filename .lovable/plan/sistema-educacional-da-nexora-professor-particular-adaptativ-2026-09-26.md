# Sistema Educacional da Nexora (Professor Particular Adaptativo)

## Objetivo
O Assistente passa a conduzir uma jornada de estudo completa a partir de uma frase ("Quero me preparar para a Guarda Municipal"): objetivo → pesquisa → currículo → diagnóstico → perfil → plano → aula interativa → exercícios → correção → memória → adaptação → revisão → simulado → envio → bloqueio → nota → evolução → novo plano. Genérico para concursos, escola, ENEM, faculdade, idiomas e cursos. Toda a inteligência pedagógica é da Nexora (regras determinísticas + base de conhecimento própria); serviços externos só como fonte (Wikipédia, páginas públicas, vídeos).

## O que é reaproveitado (sem duplicar)
- Planos de estudo atuais do Assistente (itens, respostas, análise de desempenho) — evoluídos, não substituídos.
- Sistema de Documentos/Apostilas (PDF, mapa mental, pesquisa com fontes, imagens com licença, progresso no chat) — usado para apostilas, provas, trabalhos e slides.
- Pesquisa e busca de vídeos já existentes; base de conhecimento operacional (NOKB); níveis Simples/Médio/Plus; runtime de automações (fila, retry, idempotência) para jobs e revisões; notificações; motor central de créditos.

## Etapas de construção
1. **Banco (uma migração)**: jornadas, currículo em árvore (matéria/assunto/subassunto/pré-requisito), perfil pedagógico, plano e itens, sessões, aulas e seções, banco de questões versionado com validação, avaliações (exercício/prova/simulado/diagnóstico/trabalho) com tentativas independentes e respostas, domínio por habilidade, lacunas, agenda de revisão, fontes, vídeos, eventos, erros e auditoria. RLS por dono; notas e correções gravadas só pelo servidor; gatilho no banco impede alterar respostas após envio (LOCKED) e impede editar questão já usada (gera nova versão).
2. **Cérebros** (um módulo cada, orquestrados pelo Education Orchestrator com máquina de estados e dependências): Curriculum, Research (busca→extrai→classifica→valida→compara, conflitos sinalizados), Teacher (explica→pergunta→analisa→feedback→pista→nova tentativa, sem entregar resposta antes), Assessment + Question Validator (resposta única correta, alternativas distintas, conferência matemática, escopo; reparo até aprovar), Evaluation (objetivas exatas; abertas por critérios/conceitos esperados), Learning Memory (mapa de domínio), Adaptive Engine, Planner (recalcula em atraso/melhora/dificuldade), Review (repetição espaçada), Simulation (blueprint por distribuição de matérias, questões originais), Analytics, Health.
3. **Eventos e jobs**: eventos (goal.created, assessment.locked, skill.updated, review.due, plan.recalculation.required...) disparam reações dos módulos; jobs assíncronos com estados QUEUED/PROCESSING/COMPLETED/FAILED/RETRYING/CANCELLED via runtime existente.
4. **Chat**: detecção de intenção de estudo e "continue meus estudos"; cartões interativos no chat (seleção de matérias/dificuldades, questão com resposta, resultado com nota, plano atualizado, vídeos, PDF). Nível Médio+ para jornada completa.
5. **Painel `/estudos`**: plano atual, próxima atividade, progresso, domínio por matéria/assunto, notas, tentativas, revisões, simulados, histórico — só dados reais; link na sidebar.
6. **Auditoria final**: testes automáticos de estados, validador, correção, lock no banco, adaptação e planner; fluxo ponta a ponta "Guarda Municipal" executado no Assistente real com sessão autenticada, conferindo tela e banco.

## Limites honestos
- Sem IA externa, as questões e aulas são montadas pela Nexora a partir de fontes pesquisadas e modelos pedagógicos próprios; a qualidade depende das fontes públicas encontradas. Quando o edital não for encontrado, o sistema diz isso e usa o currículo típico marcado como "não confirmado".
- Correção de respostas discursivas será por critérios e conceitos esperados, não interpretação livre.

## Detalhes técnicos
- Código em `src/lib/education/` (orchestrator, curriculum, research, teacher, assessment, validator, evaluation, memory, adaptive, planner, review, simulation, analytics, health, events) + `education.functions.ts` com `requireSupabaseAuth`.
- Integração em `intents.server.ts`/`assistant-chat.ts`; documentos via orquestrador de `src/lib/documents/`.
- Nomes de tabelas com prefixo `edu_` para não colidir com `assistant_study_*` (que são migradas/ligadas como origem do plano).
