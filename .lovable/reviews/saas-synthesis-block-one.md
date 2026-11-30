# Síntese SaaS — Bloco 1

## Instalado
- Planejador existente usa `openai/gpt-5.4-mini`, escolhido pelo usuário em 30/11/2026 e confirmado no catálogo autenticado (`workspace_models=included`, chat-completions disponível, sem depreciação). A troca afeta somente esta chamada, preservando os demais modelos. Gemini 2.5 Flash não foi usado.
- Uma chamada em streaming, sem repetição automática, com cancelamento local aos 25.000 ms; leitor nativo continua sendo o fallback.
- `screen.composition` é uma extensão opcional e versionada: intenção contextual livre, densidade e árvore de zonas flow/grid/split; nenhuma página completa predefinida é adicionada.
- Agregações tipadas count/sum/average/min/max e razão entre agregações, filtros por opções reais e campos da ficha lateral. Nenhuma expressão executável ou valor de registro vem da IA.
- Validação recusa árvores inválidas, ciclos, referências inexistentes, colunas excedidas, agregação de texto, filtros inventados e dados em telas públicas.
- A composição atravessa o contrato e fica preservada em `#nx-data`; contratos anteriores sem essa extensão continuam aceitos.

## Evidências
- 158 testes passaram em 27 arquivos do SaaS, incluindo 11 testes novos de composição, compatibilidade e persistência.
- Compilação automática final: `build OK` às 11:53:41 UTC de 30/11/2026. A geração de tipos foi refeita preservando o modelo adicional já usado por outro módulo.
- Uma chamada real leu o pedido LocaMaq com Equipamentos, Horímetro, Status, ficha e média; retornou null aos 25.007 ms por timeout. O gateway registrou `cancelled`, HTTP 499, duração de 29.981 ms. Tokens e custo não foram informados; não se presume ausência de cobrança ou que a inferência remota não iniciou.
- Não houve repetição da chamada, criação de projeto, migração, registros de exemplo nem publicação nesta etapa.

## Comparação autorizada — GPT-5.4 mini
- O planejador real recebeu uma vez o pedido completo citado no histórico: locadora de máquinas pesadas, frota por horímetro/status, vistorias de saída/devolução com fotos/itens, contratos ligados a cliente/máquina com diária e datas, alertas de revisão. Não é um benchmark idêntico ao teste Gemini anterior, que usou uma entrada reduzida.
- O gateway confirmou HTTP 200 em 13.367 ms, 2.531 tokens de entrada / 3.573 de saída, custo de 0,071907 créditos. Referência: `01a22c5a-aca5-7cb7-9b45-fdcb5d023e79`.
- A função existente retornou `null` em 13.393 ms, sem aviso de exceção: a resposta não foi aceita por `normalizeSemanticPlan`. Não houve timeout nesta execução, mas sucesso do provedor não é aprovação do contrato.
- O corpo retido no gateway está truncado (somente trechos inicial/final): não permite revalidar o JSON integral nem afirmar qual regra específica causou a rejeição. Não foi feita nova inferência para obter essa informação. O planejador atual não registra os motivos da rejeição nativa.
- 158 testes em 27 arquivos passaram após a troca; a seleção do modelo, 25s, ausência de repetição e validações de composição permanecem cobertas. Compilação automática: `build OK` às 12:07:25 UTC.
- Tipos do gateway regenerados preservando modelos adicionais; nenhuma alteração resultante nos tipos gerados.
- Não foi criado nem testado um SaaS completo na interface: esta comparação exercitou exclusivamente a leitura real e a validação do planejador. Nenhum rascunho, registro ou publicação foi alterado.

## Não comprovado / não instalado
- Nenhum dos dois testes reais produziu contrato aceito. GPT-5.4 mini concluiu a chamada dentro de 25s nesta tentativa; isso não comprova fidelidade, latência constante ou superioridade universal.
- O compilador e o runtime ainda usam as anatomias existentes. As novas zonas, médias, razões, facetas e ficha são especificações persistidas, não recursos recém-executáveis nem design livre já instalado.
- Os Blocos 2–4 precisam consumir esta gramática e validar telas reais; o planejamento ainda precisa superar o limite de tempo com uma abordagem verificada, sem repetir inferência de resultado desconhecido.
- Não há promessa de fim absoluto da padronização ou de capacidade universal.