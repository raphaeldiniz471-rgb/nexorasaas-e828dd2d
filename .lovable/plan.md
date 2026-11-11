# Montar a tela do app de verdade, sem molde fixo

## O que falta hoje
1. **Peças soltas:** hoje existe uma página inteira pronta. Ela precisa virar peças separadas, cada uma com várias formas: topo, capa, números, cartão, lista, carrossel, grade, gráfico, linha do tempo, ferramenta e estado vazio.
2. **Planta da tela:** a leitura do pedido também deve devolver a ordem das peças em cada aba e a forma de cada uma (por exemplo: capa com foto grande, depois números e carrossel). Hoje ela só devolve nome, cores, abas e campos.
3. **Montador:** uma função que lê essa planta e junta as peças. Ela entra no lugar do molde de 4 telas e das regras fixas por nicho.
4. **Regras de beleza:** tamanhos de letra (até 32px nos títulos), espaçamentos (4/8/12/16/24/32), cantos e sombras definidos pelo estilo de cada app, para que nenhum app fique igual a outro.
5. **Porteiro:** se a planta vier ruim ou com peças desconhecidas, o app é montado com uma planta própria de segurança. Nunca sai tela vazia.
6. **Movimento e cores:** trocas de tela animadas, resposta ao toque e cores tiradas da marca, sem verde, vermelho ou branco fixos.

## Impacto
- O tempo de criação continua o mesmo, porque a planta vem na mesma consulta que já existe.
- Cada aba ganha uma estrutura própria e o mesmo pedido pode render vários resultados diferentes.
- O que já funciona é mantido: treino com GIF, finanças, culinária e o salvamento no aparelho.

## Detalhes técnicos
- Arquivo novo `src/lib/nexora-engine-v2/blocks.ts` (sem acesso à rede): biblioteca de peças com variantes e o `composeScreen(plan)`.
- `architect.server.ts`: novo campo `screens[{tab, blocks[{type, variant, source}]}]` com lista fechada de opções.
- `chameleon.ts`: `renderChameleonApp` passa a chamar o montador; o `#t0-#t3` e as gavetas fixas são removidos.
- Teste novo: mesmo pedido com plantas diferentes gera telas diferentes; planta inválida cai na planta de segurança; todas as abas têm conteúdo.
