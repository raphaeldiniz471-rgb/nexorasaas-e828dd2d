# Plano: tornar o Assistente Nexora confiável em qualquer matéria

## Resultado
O Assistente responderá à pergunta atual sem trocar de assunto, usará o contexto completo da conversa e adaptará a resposta a matemática, idiomas, humanas, ciências, computação e demais temas.

## Mudanças
- Preservar a mensagem atual como autoridade e enviar ao gerador o histórico completo e ordenado da conversa.
- Classificar a natureza da pergunta e sua complexidade antes da resposta, sem limitar matérias a listas fixas.
- Manter cálculos determinísticos antes da geração textual e ampliar expressões matemáticas naturais com validação do resultado.
- Usar dados privados da conta apenas quando a pergunta exigir; aplicar a regra rígida de números comprovados somente nesses casos.
- Para conhecimento geral, exigir aderência semântica à pergunta, resposta direta e ausência de troca de tema; regenerar uma vez quando houver desvio.
- Usar pesquisa apenas para informação atual ou quando o usuário pedir fontes, nunca como substituição automática de uma pergunta comum.
- Se a resposta não puder ser confirmada, admitir a limitação em vez de inventar ou devolver conteúdo de outro assunto.
- Adicionar testes com perguntas de português, inglês, história, matemática, geografia, computação, química, artes, educação física e física, incluindo continuidade e correção do usuário.
- Validar testes, tipos, compilação e uma conversa real no Assistente.

## Detalhes técnicos
A rota atual continuará sendo a autoridade única. O roteador existente será integrado ao fluxo de confiabilidade; não será criado outro Assistente. A validação será separada entre dados privados, cálculos e conhecimento geral para evitar falsos bloqueios. Nenhum sistema pode garantir acerto absoluto sobre todo conhecimento, então o comportamento seguro será responder com precisão quando houver base e declarar incerteza quando não houver.
