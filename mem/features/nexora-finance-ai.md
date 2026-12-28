---
name: Nexora Finance AI
description: Módulo de inteligência financeira (contas, transações, categorização, orçamentos, metas, alertas, e-mails, consultor IA) com Supabase como fonte única.
type: feature
---
Aba Financeiro = duas visões: "Nexora Finance AI" (`src/components/finance/finance-ai-module.tsx`) e "Documentos" (analisador legado `FinanceAssistant`, preservado).

Arquitetura:
- Tabelas `financial_*` (connections, accounts, cards, categories, category_rules, transactions, budgets, goals, alerts, insights, notification_preferences, sync_events, recurring_transactions) com RLS `auth.uid() = user_id`.
- Provedor bancário via abstração `BankingProvider` (`src/lib/finance/provider/`), adapter Pluggy. Sem PLUGGY_CLIENT_ID/SECRET → status "indisponível", nunca dados fictícios.
- Sincronização idempotente por `(user, provider, external_transaction_id)`; `financial_sync_events` com `event_id` único.
- Categorização: regra aprendida > heurística > "outros"; correção do usuário gera regra (`financial_category_rules`).
- Alertas/e-mails reutilizam a fila `email_events` + Resend (10 templates finance). Nenhum sistema paralelo.
- Jobs: `/api/public/hooks/finance-jobs` (pg_cron `nexora-finance-jobs-hourly`, minuto 20).
- Webhook do provedor: `/api/public/webhooks/banking` (HMAC, `BANKING_WEBHOOK_SECRET`; sem segredo → 503).
- Consultor IA recebe SOMENTE agregados; fato vs hipótese explícito; nunca inventa valores nem executa operações bancárias.
- Painel do proprietário: `src/components/owner/finance-ai-ops.tsx` — apenas números agregados.
