# Limpeza universal das regras cegas do motor

## Objetivo
Nenhum app deve virar outro tipo por causa de uma palavra solta. O tipo do app sai da intenção do pedido inteiro: abas declaradas, sinais reais de comércio e o que o usuário quer fazer no app.

## O que muda
1. **Juiz único de intenção** — uma só regra decide se o app é loja, delivery, mídia, agenda, rotina ou app pessoal. Hoje cada parte do motor tem a própria lista de palavras. Cada tipo precisa de sinais fortes juntos (exemplo: delivery = comida + preço + pedido/entrega). Uma palavra sozinha nunca decide.
2. **Abas do usuário mandam** — se o pedido declara abas, nenhum molde pronto (delivery, loja, mídia, rotina) passa por cima delas.
3. **Mídia só com pedido de tocar algo** — "player", "série", "videoaulas" e "streaming" sozinhos deixam de valer. O app só vira tocador quando pede para ouvir ou assistir conteúdo, ou quando lista faixas/episódios.
4. **Rotina só quando pedida** — palavras como "metas", "progresso" ou "cuidados" sozinhas não ativam mais o molde de rotina.
5. **Ordem certa** — a leitura da IA e as abas vêm primeiro. Os moldes de delivery/loja só entram depois, quando o juiz confirma.
6. **Painel inicial universal** — a tela inicial fixa (faixa + busca + 3 números) vira peças escolhidas pela intenção: anel de meta, números com barrinhas, botões de 1 toque, cronômetro e lista com fotos. Vale para qualquer nicho: nutrição, finanças, treino, estudos, produtividade.

## Como provar que ficou limpo
- Uma bateria de pedidos difíceis por nicho (nutrição com "cardápio", treino com "série", estudos com "videoaulas", finanças com "streaming", restaurante de verdade, loja de verdade, música de verdade). Cada um precisa sair com o tipo certo.
- Todos os testes atuais continuam passando.
- Um app criado de verdade (NutriTrack) conferido na tela.

## Detalhes técnicos
- Novo `src/lib/nexora-engine-v2/intent-judge.ts` (puro): `judgeIntent(prompt) -> {kind, evidence[]}` com pontuação por sinais combinados. `isApplicationPrompt`, `detectAppKind`, `isModularAppPrompt` e `isBookingPrompt` passam a consultá-lo.
- `ai-builder.functions.ts`: o ramo de delivery só roda se o juiz confirmar e se não houver abas soberanas.
- `chameleon.ts`/`blocks/`: as peças `ring`, `microbars`, `quickadd`, `timer` e `feed` são escolhidas pela planta/intenção no lugar do molde fixo de Início.
- Teste `intent-judge.test.ts` com a bateria de pedidos e registro da regra no AGENTS.md do motor.
