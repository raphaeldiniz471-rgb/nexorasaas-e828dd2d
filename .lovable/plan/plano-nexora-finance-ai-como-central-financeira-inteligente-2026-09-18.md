# Plano: Nexora Finance AI como central financeira inteligente

## Resultado

Substituir a experiência principal baseada em oito abas por uma única tela contextual, que prioriza automaticamente o que merece atenção e abre detalhes somente quando o usuário solicitar.

## Mudanças

### 1. Central financeira única
- Remover a navegação por “Visão geral”, “Movimentações”, “Contas e cartões”, “Orçamentos”, “Metas”, “Consultor”, “Alertas” e “Configurações”.
- Criar uma abertura com leitura automática do período: saldo, entradas, saídas, disponibilidade e principais categorias, sempre derivada dos dados reais.
- Manter estados honestos quando faltarem movimentações, saldos ou histórico.

### 2. Priorização contextual
- Montar uma fila determinística de cards com esta ordem: problemas, alertas, pagamentos próximos/recorrências, alterações relevantes, oportunidades, metas e informações gerais.
- Mostrar poucos cards por vez e destacar somente evidências relevantes.
- Identificar claramente fatos e hipóteses, com origem do cálculo.

### 3. Consultor integrado
- Fixar o campo “Pergunte qualquer coisa sobre suas finanças...” na experiência principal.
- Reutilizar o consultor protegido existente, enviando apenas agregados mínimos.
- Exibir respostas e análises dentro da própria tela, sem aba separada.

### 4. Detalhes sob demanda
- Abrir movimentações, categorias, contas/cartões, orçamentos, metas, alertas, recorrências e preferências em painéis contextuais.
- Preservar busca, filtros, paginação, categorização, sincronização, conexão bancária, metas, orçamentos e preferências já funcionais.
- Nenhum recurso será recriado como página permanente com outro nome.

### 5. Experiência móvel e visual
- Organizar a tela em resumo compacto, prioridades, conversa e contexto recente.
- Garantir cards, ações e painéis utilizáveis em telas estreitas, sem menus longos.
- Manter os tokens visuais da Nexora, contraste, foco visível, alvos de toque e movimento reduzido.

### 6. Validação
- Verificar carregamento sem dados e com dados reais.
- Validar interação dos painéis e do consultor no computador e no celular.
- Confirmar que autenticação, isolamento, dados financeiros, integrações, e-mails e histórico permanecem intactos.
