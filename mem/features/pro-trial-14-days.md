---
name: Trial Pro de 14 dias
description: Trial Pro automático de 14 dias com expiração server-side, downgrade para Free e entitlements centralizados
type: feature
---

Fonte da verdade: Postgres. Colunas em `profiles`: `trial_started_at`, `trial_ends_at`, `trial_status`, `trial_used`, `plan`, `plan_source`, `subscription_status`. Auditoria em `billing_events`.

Funções SQL (somente service_role): `start_pro_trial`, `sync_billing_state`, `nexora_effective_plan`, `expire_due_trials`, `log_billing_event`. `handle_new_user` cria o trial no cadastro. `profiles_block_plan_self_update` impede alteração de plano/trial pelo cliente.

Camada central: `src/lib/billing-trial.ts` (lógica pura) + `src/lib/entitlements.server.ts` (`getBillingState`, `requirePro`, `markSubscriptionActive`). Trial Pro ativo = mesmos entitlements do Pro pago. Server fns em `src/lib/billing.functions.ts`. UI: `src/components/billing/trial-banner.tsx`.
