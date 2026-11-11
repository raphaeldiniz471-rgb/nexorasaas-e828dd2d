# Montar todo o app do zero a partir do pedido

## Objetivo
Cada app passa a ser montado do zero com base em quatro coisas: a intenção, as respostas às 3 perguntas, o enriquecimento e o pedido inteiro. Acaba o molde de 4 telas e acabam as regras que dependem de palavras soltas.

## Como vai funcionar
```text
Pedido do usuário
  -> IA (1 consulta, ~4-6s): intenção + 3 respostas + enriquecimento + PLANTA de cada tela
  -> Fotos (ao mesmo tempo, até 18s)
  -> Porteiro: confere a planta; se vier ruim, usa a planta de segurança
  -> Montador: junta as peças da biblioteca pela planta (<10ms)
  -> App pronto com estilo, funções e salvamento no aparelho
```

## O que muda
1. **A IA entrega a planta.** Além de nome, cores, abas e campos, a IA passa a dizer o objetivo de cada aba, as peças dela (em ordem), a forma de cada peça e de onde vem o conteúdo. A planta reúne as 3 perguntas: qual a dor, o que os melhores apps têm e quais peças tornam o app útil.
2. **Biblioteca de peças** (cerca de 18), cada uma com 2 a 4 formas: topo, capa (foto grande, dividida ou só texto), números, gráfico (anel, barras ou linha), cartões (foto grande, foto lateral, compacto), carrossel, grade, linha do tempo, checklist, extrato, ficha de treino, ferramenta (cronômetro, porções, contador, orçamento), estado vazio, formulário, perfil, agenda, sequência de dias e destaque.
3. **Montador.** Lê a planta, encaixa os dados reais e as fotos da IA e gera o HTML de cada aba. As ações de salvar, marcar, cronometrar e calcular são ligadas por um único motor.
4. **Inteligência própria (reserva).** Se a IA falhar ou demorar, o sistema monta a planta sozinho por intenção, não por palavra solta. Exemplos: itens com foto viram cartões grandes; valores em dinheiro viram extrato e gráfico; quantidades com repetição viram ficha e cronômetro; listas a cumprir viram checklist e sequência de dias.
5. **Regras de beleza.** Títulos de 28 a 34px, espaçamentos de 4/8/12/16/24/32, cantos, sombras e superfície definidos pelo estilo de cada app. As cores vêm só da marca: nada de verde, vermelho ou branco fixos. Contraste garantido.
6. **Acabamento.** Troca de aba animada, resposta ao toque, listas que aparecem suavemente e esqueleto de carregamento das fotos.
7. **Telas completas.** Perfil, formulários e categorias também são montados pela planta e deixam de ser iguais em todo app.
8. **Limpeza.** Saem o molde `#t0-#t3`, as gavetas fixas de abas, a tabela antiga de nichos e as escolhas de tela por palavra solta. Ficam treino com GIF, finanças, culinária, salvamento e isolamento por app.

## Impacto
- O tempo continua em 15 a 17s, porque a planta vem na mesma consulta.
- Cada app ganha uma estrutura própria, e pedidos parecidos podem render resultados diferentes.
- Risco: médio, porque muda o coração da montagem. Para controlar, a planta de segurança e os testes atuais continuam valendo.

## Detalhes técnicos
- Novo `src/lib/nexora-engine-v2/blocks/` (puro): `catalog.ts` (peças e formas), `compose.ts` (`composeApp(plan, data, look)`), `plan-guard.ts` (validação Zod e reparo), `plan-native.ts` (planta por intenção) e `runtime.ts` (motor único de ações).
- `architect/spec.ts` e `architect.server.ts`: campos `intent`, `answers{pain, best, useful}` e `screens[{tab, goal, blocks[{type, variant, source}]}]` com lista fechada de opções.
- `chameleon.ts`: `renderChameleonApp` passa a delegar para `composeApp`; `withDeclaredTabs` gera a planta; remoção do código legado.
- `index.ts`: repassar a planta; a ordem atual das etapas em paralelo é mantida.
- Testes: planta válida e inválida, mesmo pedido com plantas diferentes, todas as abas com conteúdo, sem cor fixa, ChefCraft/IronForge/FinFlow sem regressão, tempo de montagem abaixo de 10ms.
- Atualizar `src/lib/nexora-engine-v2/AGENTS.md` com a regra do montador.
