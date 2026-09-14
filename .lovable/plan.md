# Página premium de Planos — Nexora

## Objetivo

Atualizar somente a aba **Planos** para apresentar Free, Pro e Pro+ com créditos como principal diferencial, preservando a identidade visual, a assinatura Pro existente e o fluxo seguro de pagamentos.

## Implementação

1. **Catálogo oficial no backend**
   - Atualizar Free e Pro no catálogo de planos existente e adicionar Pro+.
   - Centralizar nome, preço, créditos, domínios, prioridade, subtítulo, benefícios e status no catálogo oficial.
   - Manter o código `pro` atual intacto para não afetar assinantes existentes.

2. **Estado e benefícios por plano**
   - Ampliar o estado autoritativo de Free/Pro para Free/Pro/Pro+.
   - Aplicar 100 créditos por dia no Free, 1.000 por mês no Pro e 3.000 por mês no Pro+.
   - Validar o benefício de domínio por conta: nenhum no Free, um no Pro e até três no Pro+.

3. **Pagamento seguro**
   - Generalizar o checkout atual para receber apenas o código do plano; preço, nome e benefícios serão resolvidos no backend.
   - Impedir nova compra do mesmo plano.
   - Preservar o fluxo atual do Pro e adicionar o upgrade para Pro+ com confirmação pelo backend/webhook.

4. **Nova apresentação da aba Planos**
   - Criar exatamente três cards: Free, Pro e Pro+.
   - Desktop com três colunas; tablet adaptável; celular com cards empilhados.
   - Destacar o Pro com a etiqueta “Mais popular”, borda e glow discretos.
   - Exibir botão correto conforme o plano atual: plano gratuito, plano atual, assinar ou fazer upgrade.
   - Manter “Minha assinatura” e avisos relevantes sem alterar outras abas.

5. **Comparação e créditos**
   - Adicionar “Compare os planos” com as oito linhas solicitadas.
   - Adicionar “Como funcionam os créditos?” com os exemplos fornecidos.
   - Usar os mesmos dados oficiais dos cards para evitar divergência visual.

6. **Validação**
   - Testar Free, Pro e Pro+ na lógica dos botões e no catálogo.
   - Verificar desktop e celular, legibilidade, toque e ausência de sobreposição.
   - Confirmar compilação, página renderizada e preservação do checkout Pro existente.

## Limite de escopo

Nenhuma outra aba será redesenhada. O Gerador de Criativos não será criado ou reativado.
