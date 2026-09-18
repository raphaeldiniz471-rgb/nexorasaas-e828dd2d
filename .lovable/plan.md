# Nexora Finance AI — transformar a aba Financeiro em módulo de inteligência financeira

## O que já existe (auditado)

- Aba **Financeiro** hoje é um analisador de documentos (PDF/OFX/CSV): pipeline de extração, categorização, oportunidades de economia e histórico em `finance_analyses`, com cota mensal `finance_ai`.
- Aba **IA Nexora** tem um analisador simples de metas/reserva rodando no navegador, sobre a tabela `transactions`.
- Já existe conexão bancária via provedor (Pluggy): geração de token de consentimento e sincronização de contas e movimentações, gravando em `bank_connections` e `transactions`.
- Tabela `transactions` é mínima (valor, tipo, categoria, descrição, data, id externo). Não existem tabelas de contas, cartões, orçamentos, metas, alertas, preferências ou eventos de sincronização.
- Sistema de e-mails oficial (Resend + fila `email_events` + processador agendado) já funciona e será reutilizado — nenhum segundo sistema será criado.
- Painel do proprietário com seções já existe e receberá a visão operacional.

Pontos frágeis confirmados que serão corrigidos: id da conexão bancária guardado em coluna de texto comum, ausência de restrição única no id externo da movimentação (risco real de duplicidade), ausência de webhook do provedor e nenhuma trilha de sincronização.

## O que será entregue

### Fase 1 — Base de dados e segurança
Novas tabelas com isolamento por usuário/workspace, políticas de acesso e permissões explícitas, índices por usuário, conta, data, categoria, status e id externo:
`financial_connections`, `financial_accounts`, `financial_cards`, `financial_categories` (14 categorias padrão + subcategorias + regras aprendidas), `financial_transactions`, `financial_budgets`, `financial_goals`, `financial_alerts`, `financial_insights`, `financial_notification_preferences`, `financial_sync_events`, `financial_recurring_transactions`.
Auditoria reutiliza o sistema de logs já existente. A tabela `transactions` atual é preservada e migrada por cópia (nada é apagado).

### Fase 2 — Camada de provedor e sincronização
- Abstração `BankingProvider` (interface + adaptador do provedor atual) para trocar/adicionar instituições sem reescrever o módulo.
- Tokens e identificadores de conexão guardados de forma cifrada no servidor; nunca senha, PIN ou código bancário.
- Serviço de sincronização com estados (sincronizado, sincronizando, aguardando, erro, expirada, revogada), idempotência por id externo, tentativas controladas, tempo limite e registro de cada execução.
- Endereço de webhook do provedor com validação de assinatura, proteção contra reenvio e processamento idempotente dos eventos (nova movimentação, atualização, conta atualizada, sincronização concluída/falhou, conexão revogada).

### Fase 3 — Motor de inteligência
- Categorização automática com aprendizado: quando o usuário corrige a mesma descrição repetidamente, a regra passa a valer para os próximos lançamentos.
- Detecção com critérios transparentes e configuráveis: aumento por categoria, gasto fora do padrão, cobrança recorrente provável, concentração de gastos, queda de receita. Linguagem sempre de hipótese quando for hipótese.
- Consultor com IA que recebe **apenas** agregados mínimos (totais por categoria, variações, período) — nunca dados bancários completos. Cada insight mostra o dado de origem e o cálculo; sem dados suficientes, diz isso claramente.
- Metas de economia e orçamentos por categoria com faixas de alerta configuráveis (padrão 70/85/100%).

### Fase 4 — Alertas, e-mails e preferências
- Alertas gerados por evento, com prioridade, leitura e vínculo à movimentação; central de alertas dentro do módulo.
- 10 novos modelos de e-mail na identidade oficial (nova movimentação, gasto incomum, orçamento próximo, orçamento excedido, cobrança recorrente, resumo semanal, resumo mensal, meta, conexão bancária, falha de sincronização) entrando na fila de e-mails já existente.
- Preferências por tipo de aviso e por canal (e-mail e aviso interno), respeitadas antes de qualquer envio; agrupamento para evitar excesso de mensagens.
- Resumos semanais e mensais agendados pelo processador já existente.

### Fase 5 — Interface
Aba Financeiro reorganizada em: Visão geral, Movimentações, Contas e cartões, Orçamentos, Metas, Consultor, Alertas, Configurações. O analisador de documentos atual permanece como uma das entradas de dados.
- Primeiro acesso com apresentação e consentimento claro (quais dados, para quê, como desconectar).
- Painel com saldo consolidado, entradas, saídas, economia, evolução e distribuição por categoria, comparando somente com os períodos anteriores do próprio usuário.
- Lista de movimentações com busca, filtros, ordenação e carregamento por página (rápido com milhares de lançamentos); detalhe da movimentação com "Perguntar à Nexora sobre esta movimentação".
- Visual premium escuro, responsivo, com estados de carregamento, vazios e erros bem escritos.

### Fase 6 — Proprietário, resiliência e validação
- Visão operacional no painel do proprietário: usuários ativos no módulo, contas conectadas, sincronizações, erros, alertas, e-mails enviados e falhos, uso e custo de IA — só números agregados, sem dados pessoais.
- Falha de banco, provedor, IA ou e-mail nunca derruba o resto da Nexora: tentativas, fila, alternativa e registro.
- Validação ponta a ponta: consentimento → sincronização → movimentação → categoria → insight → alerta → e-mail → ação, com reenvio do mesmo evento sem duplicar nada.

## Detalhes técnicos

- Banco: migrações com `GRANT` + RLS por `auth.uid()` e workspace; restrição única `(user_id, provider, external_transaction_id)` para idempotência real.
- Backend: `createServerFn` em `src/lib/finance/*.functions.ts` com o middleware de autenticação verificada já usado no módulo; regras em `*.server.ts`; webhook em `src/routes/api/public/webhooks/banking.ts` com verificação de assinatura.
- Provedor: `src/lib/finance/provider/banking-provider.ts` (interface) + `pluggy-adapter.server.ts` reaproveitando `src/lib/pluggy.functions.ts`.
- IA: gateway já configurado no projeto, chamado apenas do servidor, com payload reduzido a agregados.
- E-mails: novos modelos em `src/lib/email/templates.ts` e enfileiramento via `enqueueEmailEvent`; agendamentos no processador existente.
- Jobs: sincronização periódica e resumos usando o agendador já em uso no projeto.

## Limite externo (único)

Credenciais do provedor bancário (`PLUGGY_CLIENT_ID`/`PLUGGY_CLIENT_SECRET`) e o endereço do webhook precisam estar configurados no painel do provedor para a sincronização real acontecer. Toda a arquitetura, telas, adaptadores, estados e pontos de integração ficam prontos e funcionais; sem as credenciais, o módulo exibe o estado "conexão indisponível" em vez de inventar dados.
