# Nexora AI Builder — Plano de Implementação

Escopo grande. Vou dividir em fases entregáveis para você validar à medida que avançamos. Cada fase já fica funcional ao final.

## Visão geral

Nova área `/_authenticated/ai-builder` com:
- **Esquerda:** chat com IA Nexora (histórico, streaming).
- **Direita:** preview ao vivo do site gerado (desktop/tablet/mobile).
- IA gera/edita HTML+CSS+JS de um único site (single-file premium) usando Lovable AI (Gemini), em modo "agência" (design + UX + copy + conversão).
- Cada geração consome **Créditos Nexora** com a tabela definida.
- Sistema de **versões automáticas** (snapshots).
- Marca "Powered by Nexora" no preview do Free; removível no Pro.

## Fases

### Fase 1 — Banco de dados (migração única)
Novas tabelas:
- `ai_builder_projects` (id, user_id, name, current_version_id, created_at, updated_at)
- `ai_builder_versions` (id, project_id, user_id, version_number, html, prompt, created_at)
- `ai_builder_messages` (id, project_id, user_id, role, content, created_at)
- `nexora_credits` (user_id PK, daily_balance int, bonus_balance int, daily_reset_at timestamptz)
- `nexora_credit_ledger` (id, user_id, delta int, kind text [daily_consume|bonus_consume|daily_reset|bonus_grant|purchase|admin], description, project_id null, created_at)
- `nexora_credit_packages` (id, name, credits int, price_brl numeric, active bool, sort_order)
- `nexora_credit_purchases` (id, user_id, package_id, credits int, amount numeric, method text, status text, mp_payment_id text unique, created_at, paid_at)

Funções DB:
- `nexora_consume_credits(user_id, amount, kind, description, project_id)` — consome diário primeiro, depois bônus; retorna saldo.
- `nexora_ensure_daily(user_id, plan text)` — se `daily_reset_at < now()`, zera/define 10 (free) ou 20 (pro), avança `daily_reset_at` para próximo 19:00 BRT.
- `nexora_grant_bonus(user_id, amount, description)`.
- Trigger em `profiles` para criar linha `nexora_credits` automaticamente.

RLS: usuário só vê os próprios; ledger/purchases somente leitura via API; pacotes leitura pública (authenticated).
GRANTs padrão + service_role.
Seeds: pacotes 50/100/250/500/1000 com preços definidos.

### Fase 2 — Server functions de créditos
`src/lib/credits.functions.ts`:
- `getCreditsState()` → ensureDaily + retorna `{ daily, bonus, nextResetAt, plan }`.
- `listLedger()`, `listPurchases()`, `listPackages()`.

### Fase 3 — Builder (chat + geração)
`src/lib/ai-builder.functions.ts`:
- `createProject({ name })`
- `listProjects()`, `getProject(id)` (com versão atual + histórico de mensagens)
- `chatBuilder({ projectId, message })`:
  1. Define custo (full=5, page=2, big=3, medium=2, small=1) classificando intent via prompt curto OU heurística (se projeto sem versão → 5; senão 2 por padrão; comandos com "nova página"=2, "grande/refaça"=3, "pequena/troque cor"=1).
  2. `nexora_consume_credits`; se falhar → erro 402-like.
  3. Chama Gemini com system prompt "agência IA", contexto = versão atual + últimas mensagens.
  4. Espera HTML completo (single file com Tailwind CDN, animações, responsivo, SEO básico). Se plano = free, injeta badge "Powered by Nexora" fixa.
  5. Cria nova versão (version_number++), salva mensagens user+assistant.

Limite: mantemos as últimas 4 versões "ativas" como histórico visível (todas ficam no banco).

### Fase 4 — UI `/ai-builder`
- Sidebar item "🚀 Criador IA" (Nexora AI Builder).
- Layout 2 colunas (stack em mobile):
  - **Esq:** lista de projetos colapsável + chat (AI Elements style — bolhas, streaming via fetch para server fn, indicador "Gerando…").
  - **Dir:** toolbar (Desktop/Tablet/Mobile, dropdown de versões, botão "Publicar"/"Baixar HTML"), `<iframe srcDoc={html}>` responsivo.
- Header com badge **⚡ X Créditos · 🕖 renova em Hh Mm** + botão "💎 Comprar Créditos".
- Modal "Sem créditos" com CTAs Comprar / Assinar Pro.

### Fase 5 — Compra de créditos (Mercado Pago)
`src/lib/mp.functions.ts` — adicionar:
- `createCreditCheckout({ packageId })` → cria `preference` MP (PIX + cartão crédito + débito, sem boleto: `payment_methods.excluded_payment_types=[{id:"ticket"}]`), `external_reference = purchase.id`, salva `nexora_credit_purchases (status=pending)`, retorna `init_point`.

Webhook (estender `src/routes/api/public/webhooks/mp.ts`):
- Adicionar branch `type === "payment"`: busca pagamento, se `status=approved`, idempotência via `mp_payment_id`, marca purchase=paid, credita bônus via `nexora_grant_bonus`, registra ledger `purchase`.
- Continua tratando `preapproval` (Pro) como hoje + **ao virar `authorized`** dispara `nexora_grant_bonus(user, 200, "Bônus Pro")` uma única vez por preapproval (idempotência via event_id).

UI compra: página/modal `/_authenticated/creditos` listando pacotes, histórico de compras e ledger.

### Fase 6 — Admin
`/_authenticated/admin/creditos` (gate `has_role admin`):
- CRUD pacotes, ajustar créditos de usuário (add/remove → ledger `admin`), tabela top consumidores, total vendido, lista de purchases.

### Fase 7 — Polimento
- Cron leve client-side: ao montar header, chamar `getCreditsState()` (que faz ensureDaily); contador countdown calculado no client.
- Animações premium na landing do builder (Framer-like via CSS).
- Mensagens de sucesso/erro toast.

## Detalhes técnicos

**Renovação 19:00:** ensureDaily calcula próximo 19:00 em `America/Sao_Paulo` (`date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '19 hours'`, se já passou +1 dia).

**Plano detection:** `profiles.plan` ('free'|'pro') — já existe.

**Bônus 200 Pro:** marcador `pro_bonus_granted_at` em `profiles` (nullable) — só concede 1x por ciclo; novo ciclo se `now() - pro_bonus_granted_at > 25 dias` E `preapproval.status=authorized`.

**Streaming:** chat usa AI SDK `useChat` apontando para `/api/ai-builder-chat` (server route) que faz `streamText` e ao final persiste versão + mensagens via `onFinish`.

**Custos configuráveis:** tabela `nexora_settings` (key/value json) com defaults — admin edita.

## Confirmações antes de começar

1. **Posso seguir com todas as 7 fases em sequência** (vai gerar bastante código) ou prefere parar para revisar ao fim da Fase 4 (builder funcional sem compra de créditos ainda)?
2. **Mercado Pago já está com `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET`** ✅ — só confirmo se posso usar o mesmo webhook URL atual (`/api/public/webhooks/mp`) para receber também eventos `payment` dos pacotes.
3. **Plano Pro hoje custa R$ 29,90/mês** e dará **200 créditos bônus por ciclo de assinatura**, certo?
