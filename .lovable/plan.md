# 🩺 Saúde da Nexora — Painel Administrativo

Centro de monitoramento, diagnóstico e correção da plataforma, **visível apenas para administradores** (role `admin` na tabela `user_roles`).

---

## 1. Acesso restrito

- Nova rota `/_authenticated/saude-nexora`.
- `beforeLoad` chama `has_role(auth.uid(), 'admin')`. Se não for admin → redireciona para `/dashboard`.
- Item no sidebar aparece apenas quando o usuário é admin (mesmo padrão já usado em `/admin`).

---

## 2. Banco de dados (migração)

Quatro tabelas novas em `public`, todas com RLS + GRANT (admin via `has_role`):

- **`nexora_health_modules`** — catálogo dos módulos monitorados (criador de sites, créditos, Mercado Pago, login, CRM, agenda, webhooks, banco, APIs, etc). Campos: `key`, `name`, `category`, `last_check_at`, `status` (`healthy|warning|critical|unknown`), `latency_ms`.
- **`nexora_health_errors`** — central de erros. Campos: `module_key`, `type` (execution, api, integration, payment, db, loading, loop, timeout, broken_fn, missing_component, missing_dep, invalid_route, performance), `severity` (`low|medium|high|critical`), `title`, `message`, `file_path`, `function_name`, `stack`, `suggested_cause`, `impact`, `suggested_fix`, `auto_fixable` bool, `status` (`open|investigating|resolved|ignored`), `occurred_at`, `resolved_at`, `resolved_by`.
- **`nexora_health_fix_log`** — histórico permanente (nunca apagado automaticamente). Campos: `error_id`, `admin_id`, `action` (`fix|fix_all|restore|test`), `backup_id`, `result` (`success|failed|partial`), `details jsonb`, `tests_passed jsonb`, `created_at`.
- **`nexora_health_backups`** — snapshots antes de correções. Campos: `admin_id`, `scope` (`error|fix_all`), `snapshot jsonb` (estado dos módulos + contadores), `created_at`, `restored_at`.

Trigger de checagem: tabelas críticas (`profiles`, `nexora_credits`, `nexora_credit_purchases`, `payment_sales`, `user_roles`, `published_sites`) **bloqueadas** por uma função de segurança quando a origem for o módulo de "Resolver Todos" — explicado abaixo.

---

## 3. Server functions (`src/lib/health.functions.ts`)

Todas com `requireSupabaseAuth` + verificação `has_role('admin')`:

- `healthDashboard()` — agrega: status global (🟢/🟡/🔴), total de erros, resolvidos, pendentes, tempo médio de correção, status por módulo.
- `healthRunCheck()` — executa probes leves: ping ao DB (`select 1`), checa Mercado Pago (`MP_ACCESS_TOKEN` válido), Lovable AI (`LOVABLE_API_KEY`), Pluggy, contagem de webhooks com falha nas últimas 24h, builders sem versão, publicações órfãs, jobs travados. Insere/atualiza linhas em `nexora_health_modules` e cria erros novos em `nexora_health_errors` quando detecta.
- `healthListErrors({ status?, severity?, module? })` — lista paginada.
- `healthGetError({ id })` — detalhe com origem, função, arquivo, causa, impacto, solução sugerida e histórico de tentativas.
- `healthCreateBackup({ scope, errorId? })` — snapshot em `nexora_health_backups`.
- `healthFixError({ id })` — fluxo: backup → marcar `investigating` → aplicar correção segura (apenas se `auto_fixable=true` e tipo na **whitelist**: limpar webhooks duplicados, reprocessar evento pendente, recalcular saldo diário via `nexora_ensure_daily`, regenerar slug duplicado, recompilar versão atual de projeto sem html) → rodar testes → marcar `resolved` + log.
- `healthFixAll({ confirm: true })` — exige `confirm`. Backup completo, itera apenas erros `auto_fixable=true` e não bloqueados, executa em transação por erro, registra cada um. Aborta se algum teste falhar.
- `healthRunTests()` — bateria: login (verifica `auth.users` acessível), créditos (`nexora_ensure_daily`), assinaturas/pagamentos (lê `payment_sales`), gerador (cria/deleta projeto fictício do admin), publicação (valida slug), domínios (lista), assistente (ping AI gateway), banco (latência). Retorna `{ name, ok, ms, error? }[]`.
- `healthRestoreBackup({ id })` — restaura snapshot e registra em `fix_log`.

### Regra de segurança (hardcoded no handler)

Operações **proibidas** em qualquer correção automática:
- `DELETE` em `profiles`, `auth.users`, `nexora_credits`, `nexora_credit_purchases`, `payment_sales`, `payment_subscriptions`, `user_roles`.
- `UPDATE` em colunas de saldo/plano/role/status financeiro.
- Alterar `published_sites` de outro usuário.

Tentativas são rejeitadas e registradas como erro `critical` com `auto_fixable=false`.

---

## 4. UI — `src/routes/_authenticated/saude-nexora.tsx`

Layout em abas:

```text
┌────────────────────────────────────────────────────────┐
│ 🩺 Saúde da Nexora                  [Rodar Diagnóstico] │
├────────────────────────────────────────────────────────┤
│ [Dashboard] [Erros] [Módulos] [Histórico] [Backups]    │
├────────────────────────────────────────────────────────┤
│ 🟢 Sistema Saudável    Erros: 0 | Pendentes: 0         │
│ Tempo médio de correção: 1m 12s                        │
│                                                        │
│ Módulos:  🟢 Login   🟢 Créditos   🟡 Mercado Pago     │
│           🟢 CRM     🔴 Webhooks   🟢 Gerador          │
└────────────────────────────────────────────────────────┘
```

- **Dashboard**: cards de status global, contadores, gráfico simples (módulos por status), lista dos 5 erros mais recentes.
- **Erros**: tabela filtrável (tipo, módulo, severidade, status). Linha → drawer com diagnóstico completo + botão **🔧 Resolver Erro**. Botão **⚡ Resolver Todos os Problemas** abre `AlertDialog` exigindo digitar `CONFIRMAR` antes de habilitar.
- **Módulos**: grid com status de cada módulo + última checagem + latência + botão "Recheckar".
- **Histórico**: tabela read-only de `nexora_health_fix_log` (nunca apagada).
- **Backups**: lista com botão **↩ Restaurar Versão Anterior**.

Polling a cada 30s na aba Dashboard via TanStack Query (`refetchInterval`).

---

## 5. Monitoramento 24/7

`pg_cron` roda `healthRunCheck` a cada 5 minutos chamando o endpoint público `/api/public/hooks/health-check` autenticado com o anon key (padrão do guia). Endpoint:
- Verifica `apikey` header.
- Executa as mesmas probes da função manual.
- Atualiza `nexora_health_modules` e insere erros novos.

---

## 6. Sidebar

Adicionar item "🩺 Saúde da Nexora" no `app-sidebar.tsx`, **renderizado apenas se `has_role('admin')`** (mesma query já usada para mostrar `/admin`).

---

## 7. Detalhes técnicos

- Whitelist de correções seguras isolada em `src/lib/health-fixes.server.ts`. Cada fix é uma função pura `(ctx) => Promise<FixResult>` registrada por `error.type`.
- Testes automáticos em `src/lib/health-tests.server.ts`.
- Severidade calculada automaticamente: timeout/api → médio; pagamento/db → alto; loop/função quebrada/integração crítica → crítico.
- Sem mudanças em rotas existentes, exceto adicionar item no sidebar.
- Nenhum arquivo do `src/integrations/supabase/*` é tocado.

---

## Resumo do que será criado

- 1 migração (4 tabelas + RLS/GRANT + cron).
- `src/lib/health.functions.ts`, `health-fixes.server.ts`, `health-tests.server.ts`.
- `src/routes/_authenticated/saude-nexora.tsx` + componentes em `src/components/health/*`.
- `src/routes/api/public/hooks/health-check.ts`.
- Atualização de `src/components/app-sidebar.tsx`.

Confirma para eu implementar?
