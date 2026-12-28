# Plano: Apostilas que passam no controle de qualidade

## Resultado
Pedidos de apostila (qualquer tema) passam a gerar um PDF completo, com vários capítulos em mapa mental, sem cair na mensagem "Não consegui concluir este material com qualidade suficiente".

## Etapas
1. **Descobrir a reprovação exata** — registrar o motivo de cada tentativa recusada (tema, tamanho, número de capítulos, perguntas, formato) e reproduzir o pedido "apostila sobre o descobrimento do Brasil" para ver qual regra reprova.
2. **Gerar por partes em vez de tudo de uma vez** — primeiro o roteiro (10-14 capítulos + perguntas), depois o texto de cada capítulo separadamente. Cada parte curta passa na qualidade com mais facilidade e o total fica extenso.
3. **Consertar só o que falhou** — quando um capítulo vier curto ou fora do tema, refazer apenas aquele capítulo (até 2 vezes), mantendo os que já estão bons.
4. **Alinhar as regras** — o validador do pedido e o validador do PDF passam a usar os mesmos critérios (sem exigir coisas contraditórias, como formato de texto corrido para algo que é estruturado em capítulos).
5. **Garantir que a apostila vá para o gerador de PDF** — o pedido não pode ser desviado antes para a pesquisa/resposta comum.
6. **Nunca inventar** — continua proibido criar dados; se o tema não tiver base, avisa com honestidade.

## Validação
- Gerar apostila real pelo Assistente sobre Descobrimento do Brasil e mais 2 temas diferentes.
- Baixar os PDFs e conferir: várias páginas, mapa mental clicável, capítulos completos, perguntas e gabarito.
- Rodar os testes do Assistente e a compilação.

## Detalhes técnicos
- Log de motivos em `validateAgainstContract` e no validador de `mindmap-pdf.server.ts`.
- Nova geração em duas fases dentro de `buildMindMapWorkbook` (outline JSON → capítulos individuais), reaproveitando `generateContent`.
- Reparo por capítulo antes da validação final; mínimos agregados (≥8 tópicos, ≥8 perguntas, ≥6.500 caracteres) verificados na soma.
- Conferir a ordem de roteamento em `assistant-chat.ts` para a intenção de apostila vir antes da pesquisa.
