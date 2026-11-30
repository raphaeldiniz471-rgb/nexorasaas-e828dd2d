# Síntese SaaS — Bloco 1

## Instalado
- Planejador existente usa `google/gemini-3.8-flash`, escolhido pelo usuário e confirmado no catálogo autenticado. Gemini 2.5 Flash tem expiração anterior à data desta etapa; não foi usado.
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

## Não comprovado / não instalado
- O teste real não produziu contrato aceito: não há comprovação de latência adequada ou superioridade do modelo escolhido.
- O compilador e o runtime ainda usam as anatomias existentes. As novas zonas, médias, razões, facetas e ficha são especificações persistidas, não recursos recém-executáveis nem design livre já instalado.
- Os Blocos 2–4 precisam consumir esta gramática e validar telas reais; o planejamento ainda precisa superar o limite de tempo com uma abordagem verificada, sem repetir inferência de resultado desconhecido.
- Não há promessa de fim absoluto da padronização ou de capacidade universal.