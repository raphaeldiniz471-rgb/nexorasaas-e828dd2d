# Educational Intent Engine — camada de interpretação sobre o sistema educacional existente

Não recria nada: adiciona uma camada entre a mensagem do Assistente e o orquestrador educacional atual (`startJourney`, `startDiagnosis`, `openLesson`, `createActivity`, `resumeState`, `dashboard`). Sem IA externa (regra do projeto): interpretação por léxico extensível + normalização + contexto + memória.

## O que o usuário vai notar
- Frases variadas ("quero treinar pro Enem", "me ajuda a estudar pra prova do Enem", "quero passar em Medicina") abrem a mesma preparação.
- A primeira resposta confirma o objetivo e faz **uma pergunta por vez** (objetivo, experiência, nível, tempo/dia, data), pulando o que já está salvo.
- Respostas livres viram dados ("2h na semana, sábado 4h" → seg–sex 120 min, sáb 240 min).
- "Não sei meu nível" → diagnóstico; histórico suficiente → sem diagnóstico repetido.
- "Não entendi", "me ajuda", "o que devo estudar?", "como estou indo?", "quero revisar matemática", "está muito fácil", "quero fazer um simulado", "crie uma apostila de matemática para o ENEM", "me indica um vídeo sobre função quadrática" executam ações reais usando o estado atual.
- Pedidos compostos ("estudar matemática e depois simulado") viram fila ordenada.
- Nada de métricas inventadas nem promessa de aprovação.

## Arquitetura

```text
mensagem -> normalize -> lexicon (sinais) -> entidades -> contexto (conversa + slots pendentes)
        -> memória (edu_learner_profile + jornada ativa + mastery)
        -> resolver (intents + confiança) -> policy (executar | usar contexto | perguntar)
        -> action registry -> orquestrador existente -> persistência -> resposta + próximo passo
```

Novos módulos em `src/lib/education/intent/`:
- `lexicon.ts` — banco de sinais por intenção (todas as 44 intenções pedidas), sinônimos, variações sem acento/gíria ("pro", "pra", "tô"), pesos; registro extensível (`registerIntent`).
- `normalize.ts` — minúsculas, acentos, contrações, números por extenso ("duas horas").
- `entities.ts` — exames/concursos/matérias/idiomas conhecidos **e** entidades arbitrárias por padrão ("concurso de X da prefeitura de Y", "para o/a X"); curso-alvo (Medicina), prazo/datas, disponibilidade semanal, nível, dificuldade relatada.
- `resolver.ts` — pontuação multi-sinal, `intent_confidence / entity_confidence / context_confidence`, múltiplas intenções ordenadas, prioridade de fonte (explícito > recente > memória confirmada > histórico > inferência; inferência marcada como tal).
- `slots.ts` — perguntas de coleta (objetivo, experiência, nível, tempo, prazo) com opções sugeridas, uma de cada vez; pergunta contextual para dificuldade ("qual parte de matemática…").
- `actions.ts` — registro intenção → ação idempotente, reusando o orquestrador: não cria plano/jornada duplicado para o mesmo alvo (atualiza), reusa diagnóstico recente, continua aula em andamento. Apostila → sistema de Documentos existente; vídeo → busca de vídeos existente; revisão/exercícios/simulado → `createActivity`.
- `explain.ts` — "não entendi": simplifica, novo exemplo, analogia, pergunta curta; na 2ª falha escala para pré-requisito (via currículo).
- `engine.server.ts` — pipeline completo, chamado por `intents.server.ts` no lugar das regex educacionais atuais (linhas ~205–231), mantendo o resto do Assistente intacto.

## Persistência (migração)
- `edu_learner_profiles` (1 por usuário+alvo): objetivo, curso-alvo, experiência, nível declarado, disponibilidade semanal (JSON), prazo, preferências de dificuldade (temporária vs perfil), origem/confiança de cada campo.
- `edu_intent_events`: mensagem normalizada, intenções, entidades, confianças, ação executada, resultado (aprendizado contínuo/auditoria).
- `edu_dialog_state`: slot pendente e fila de intenções por usuário (para respostas curtas como "1 hora").
- Dificuldades relatadas atualizam mastery/prioridade/revisões da jornada existente.
- RLS: leitura só do dono; escrita apenas pelo servidor (mesma regra dos `edu_*`); GRANTs corretos.
- Planner passa a usar disponibilidade semanal e prazo do perfil.

## Testes
- Unitários (vitest): todas as frases de exemplo do pedido + variações novas, entidades arbitrárias, respostas livres, multi-intenção, prioridade de conflito, confiança/perguntar, não repetir perguntas.
- E2E no app (sessão real): fluxo ENEM completo (5 perguntas → diagnóstico → plano → aula), "continuar" com mastery avançado priorizando lacunas, Guarda Municipal + "dificuldade em português" alterando prioridades, "não entendi", "como estou indo?", simulado, apostila, vídeo; conferir linhas no banco e ausência de duplicatas.
- Corrigir qualquer fluxo que não gere ação real antes de concluir.

## Limites honestos
- Sem IA externa, "entender novas formas de dizer" vem de léxico amplo + normalização + contexto; frases muito fora do padrão caem em pergunta de esclarecimento, não em chute.
- Vídeos dependem da busca existente (que no último teste retornou zero).
