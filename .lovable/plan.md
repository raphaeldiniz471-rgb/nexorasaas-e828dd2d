# Plano: continuidade cinematográfica da apresentação Nexora

## Resultado
Transformar a página atual em uma narrativa visual única, preservando integralmente conteúdo, botões, autenticação, rotas, planos, pagamentos e demais integrações.

## Intervenção visual
- Unificar o fundo das áreas em uma progressão contínua de preto, carvão e luz dourada sutil, sem reinícios de paleta.
- Substituir cortes, bordas horizontais pesadas e grandes vazios por sobreposições suaves e transições graduais.
- Criar uma linha de luz e profundidade que atravesse toda a página e conecte cada momento visual ao seguinte.
- Fazer cenas e mockups ultrapassarem discretamente seus limites atuais, tornando-se elementos de passagem entre ideia, ecossistema, benefícios e funcionamento.
- Reorganizar visualmente módulos em benefícios, benefícios em fluxo e interface em conversa com o Assistente, sem alterar os dados ou componentes atuais.
- Reduzir progressivamente a densidade visual antes da chamada final para criar foco e respiro.

## Movimento por rolagem
- Evoluir o componente de revelação existente para calcular progresso local de rolagem com `requestAnimationFrame` e variáveis CSS.
- Aplicar deslocamentos e escalas pequenos em cenas, mockups, luzes e painéis, evitando animações contínuas ou exageradas.
- Manter a experiência completa sem JavaScript e desativar transformações para quem prefere movimento reduzido.

## Mobile
- Preservar largura total sem rolagem horizontal, textos cortados ou botões fora da tela.
- Usar continuidade vertical por luz, textura e sobreposição, em vez de separadores entre áreas.
- Ajustar a intensidade e amplitude dos movimentos para telas pequenas e aparelhos menos potentes.

## Arquivos
- `src/components/landing/scroll-reveal.tsx`: ampliar o mecanismo atual de rolagem, sem criar motor paralelo.
- `src/routes/index.tsx`: adicionar apenas os vínculos visuais necessários entre as áreas existentes.
- `src/styles.css`: consolidar fundo, transições, sobreposições e movimentos responsivos.

## Validação
- Revisar visualmente computador e celular em vários pontos da rolagem.
- Confirmar continuidade entre todas as áreas, ausência de cortes, sobreposições incoerentes e rolagem horizontal.
- Confirmar FAQ, menu, botões, links e preferência de movimento reduzido.
- Verificar compilação e erros de execução.
- Confirmar e encerrar os alertas de segurança já corrigidos nas tabelas internas, sem alterar o uso normal do produto.
