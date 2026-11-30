# Síntese SaaS — Bloco 1

## Instalado
- Planejador existente usa `openai/gpt-5.4-mini`, escolhido pelo usuário em 30/11/2026 e confirmado no catálogo autenticado (`workspace_models=included`, chat-completions disponível, sem depreciação). A troca afeta somente esta chamada, preservando os demais modelos. Gemini 2.5 Flash não foi usado.
- Uma chamada em streaming por execução, sem repetição automática, com cancelamento local aos 25.000 ms; leitor nativo continua sendo o fallback.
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

## Correção e validação autorizada — 30/11/2026, 12:25–12:30 UTC
- Diagnóstico registra categorias fixas e caminhos estruturais, sem pedido, nomes de cadastros, resposta ou mensagem arbitrária do provedor. Mantém recusa, prazo, ausência de repetição e fallback; não relaxa validações.
- Primeira execução desta correção ainda usava JSON livre: HTTP 200 em 16.831 ms, 2.744 tokens de entrada / 4.510 de saída, 0,089412 créditos, log `01a22c6b-059d-7afe-b01e-a392efe0d08a`. Rejeições agora observadas: zonas sem indicadores, filtros, ficha ou entidade e hierarquia órfã/cíclica. O corpo integral dessa primeira execução não foi capturado; não se presume o restante.
- Correção: schema estrito enviado no parâmetro próprio do provedor, não como texto do pedido; composição obrigatória mas nullable apenas na inferência, preservando contratos antigos. Instruções explicitam raiz container, correspondência entre zonas/dados, nomes e ações permitidos.
- Segunda execução: HTTP 200 em 6.489 ms (6.543 ms locais), 2.160 / 2.156 tokens, 0,045288 créditos, log `01a22c6c-38c3-7c9d-919f-474beed8d258`. Estrutura passou, mas foram identificadas ação submit indevida em auth e exigências falsas do leitor: tipos de máquina eram tratados como campos, assim como uma explicação de vistoria. Resposta completa capturada somente em arquivo temporário, revalidada offline sem custo adicional.
- Leitor corrigido cirurgicamente para distinguir esses contextos de prosa das declarações de campos, com regressões preservando listas e etapas literais; autenticação continua nativa e o prompt proíbe submit genérico nessa tela. Não se trata de um parser universal.
- Terceira execução, após essas correções: **aceita integralmente pelo contrato sem editar a resposta**, HTTP 200 em **5.482 ms** (5.535 ms locais), 2.205 / 1.881 tokens, 0,040473 créditos, log `01a22c6e-02ad-7622-bd82-4fa0c8e02c4b`. Foram quatro entidades (Máquinas, Vistorias, Contratos, Clientes), nove telas, uma composição e cinco perguntas pendentes.
- Cada execução foi uma verificação deliberada após mudança de código/instrução e resultado anterior conhecido; nenhuma repetição automática. Total destas três chamadas: 0,175173 créditos, conforme gateway; a comparação anterior não está incluída.
- Resposta aceita → normalizador → compilador existente → auditoria sem problemas; contrato preservado sem alterações em #nx-data. SQL apenas gerado e auditado, nunca executado. Nenhum projeto criado/alterado ou publicado; não houve teste de um novo SaaS com conta real na interface nesta correção.
- **167 testes em 28 arquivos passaram**: suíte SaaS e estrutura, incluindo diagnóstico sem vazamento, ação de auth recusada, exemplos não confundidos com campos e preservação de declarações. Avisos do ambiente JSDOM sobre scrollTo não são falhas de teste nem prova de navegador real.

## Veredito sincero: formato aprovado; Fase 1 não está 100% fiel ao negócio
- A leitura finalmente produziu um contrato válido em uma chamada real. Isso prova aceitação desta resposta, não desempenho constante nem completude universal.
- Horímetro numérico, três estados da frota, tipo saída/devolução, diária monetária e datas estão representados. Há cadastro de clientes, mas cliente/máquina nos contratos são texto, sem relação referencial validada.
- Checklist foi reconhecido nas perguntas, mas a resposta aceita não modelou seus itens nem uma interação de checagem. Fotos também ficaram nas perguntas, sem upload. Não foram silenciosamente considerados implementados.
- Alertas de revisão ficaram nas perguntas: faltam critério/limiar de revisão e execução automática. Uma data de última revisão não implementa o alerta pedido.
- A nova composição só aparece na lista de máquinas (oito outras telas têm composition=null), e os Blocos 2–3 ainda não a desenham/executam. Não é prova de telas autorais ou fim da padronização.
- Perguntas pendentes estão no contrato; nesta correção não foi criado fluxo adicional para respondê-las nem regra que bloqueie a entrega por toda lacuna de negócio. Aceitação pelo schema NÃO certifica cobertura integral do prompt.

## Não comprovado / não instalado
- Os dois testes anteriores a esta correção não produziram contrato aceito; a terceira execução acima produziu. Não é benchmark repetido, garantia de latência ou superioridade universal.
- O compilador e o runtime ainda usam as anatomias existentes. As novas zonas, médias, razões, facetas e ficha são especificações persistidas, não recursos recém-executáveis nem design livre já instalado.
- Os Blocos 2–4 precisam consumir esta gramática e validar telas reais; completude semântica, tratamento das pendências e verificação de produção continuam fora do que foi comprovado.
- Não há promessa de fim absoluto da padronização ou de capacidade universal.