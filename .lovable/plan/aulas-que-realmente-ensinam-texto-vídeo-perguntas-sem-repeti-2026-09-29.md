# Aulas que realmente ensinam (texto + vídeo + perguntas sem repetição)

## Situação atual (verificada)
- Só existem 9 aulas geradas em 4 cursos; a aula é montada na hora a partir de um resumo curto de pesquisa (`buildLessonSections`), com poucos blocos de texto e 3 perguntas.
- Vídeos da aula são "complementares" e podem faltar; perguntas não têm controle de repetição entre aulas/sessões.

## O que o aluno vai ver
Cada aula passa a ter uma estrutura fixa de professor, na ordem:

```text
1. Abertura: o que vai aprender e por que cai na prova
2. Conceito explicado em linguagem clara (com definição destacada)
3. Vídeo principal do assunto (toca dentro da aula)
4. Aprofundamento dividido em tópicos curtos
5. Exemplos práticos / casos
6. Como cai no concurso (padrão da banca, pegadinhas)
7. Pontos de atenção (erros comuns)
8. Vídeo de revisão / aprofundamento
9. Resumo estratégico em tópicos + mapa rápido
10. Perguntas finais (5 a 8), liberadas ao terminar a leitura
```

- Texto dividido em passos com "Próximo", progresso salvo e retomada no ponto exato (já existe e será mantido).
- Perguntas finais: primeiro questões reais/adaptadas do banco sobre o tema, depois questões Nexora feitas a partir do texto da própria aula. Nunca repetem para o mesmo aluno no curso (nem entre aulas, exercícios ou simulados), e nunca há duas iguais na mesma lista.
- Cada resposta mostra a correção e a explicação ligada ao trecho da aula.

## Como o conteúdo é produzido (sem IA externa, sem inventar)
- Fontes combinadas por tema: enciclopédia pública, texto de lei oficial (Planalto) quando o tema é jurídico, explicações das questões reais do banco e a pedagogia da matéria já existente.
- Um compositor próprio organiza esse material nos 10 blocos acima, reescreve em frases curtas, extrai definições, exemplos e "pegadinhas" a partir das questões reais.
- Validador de qualidade: a aula só é liberada com tamanho mínimo por bloco, pelo menos 1 vídeo e perguntas suficientes; se faltar, amplia a busca antes de mostrar (nunca tela em branco).
- Aulas antigas curtas são refeitas automaticamente quando o aluno abrir (progresso anterior preservado).

## Pré-preparo
- Ao abrir o curso, as próximas aulas do módulo atual são preparadas em segundo plano, para abrirem na hora.

## Testes
- Testes automáticos do compositor, validador e anti-repetição.
- Teste real no navegador (celular e computador): abrir curso PF e Tribunais, ler aula inteira, assistir vídeo, responder perguntas, abrir outra aula e confirmar que nenhuma pergunta se repete.

## Detalhes técnicos
- `brains.server.ts`: novo `composeLesson(topic, subject, sources, pedagogy)` substitui o conteúdo de `buildLessonSections` (mesmos tipos `LessonSection`, novos kinds `definition`, `exam_tip`, `pitfall`, `summary`, `video`).
- `researchTopic`: buscar mais material (seções completas, até ~6k caracteres) + fonte legal quando `bankSlugFor` indicar direito/legislação.
- `orchestrator.server.ts` `openLesson`: garantir 2 vídeos (via `findVideos`/`youtubeSearch`) antes de gravar; inserir blocos `video` na sequência; `createAssessment` com 5–8 questões.
- Anti-repetição: hash normalizado do enunciado (`stem_hash`) em `edu_questions` + exclusão de itens do banco já usados por jornada (tags `bank:*` já existentes, estendido a todas as avaliações) + deduplicação dentro da lista. Migração aditiva com índice por `(journey_id, stem_hash)`.
- Versão de aula (`sections.version = 2`); aula v1 não concluída é regenerada em `lessonView`.
- `estudos.$id.tsx` `LessonView`: renderizar novos blocos (caixas de definição/dica/atenção, vídeo embutido, resumo), perguntas finais após último bloco.
- Pré-geração em segundo plano das 2 próximas aulas do módulo em `centralView`/abertura do curso.
