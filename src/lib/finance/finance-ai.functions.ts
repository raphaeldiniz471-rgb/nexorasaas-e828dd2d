/**
 * NEXORA FINANCE AI — funções de servidor do módulo.
 * Todas exigem sessão verificada; RLS garante o isolamento por usuário.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { z } from "zod";

export const financeOverview = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { buildOverview, budgetStatus, deterministicInsights } = await import("./intelligence.server");
    const db = context.supabase;
    const overview = await buildOverview(db, context.userId, 0);
    const budgets = await budgetStatus(db, context.userId);
    const [{ data: accounts }, { data: cards }, { data: connections }, { count: unread }] = await Promise.all([
      db.from("financial_accounts").select("*").eq("user_id", context.userId).order("created_at"),
      db.from("financial_cards").select("*").eq("user_id", context.userId).order("created_at"),
      db.from("financial_connections").select("*").eq("user_id", context.userId).order("created_at"),
      db
        .from("financial_alerts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .is("read_at", null),
    ]);
    return {
      overview,
      budgets,
      insights: deterministicInsights(overview, budgets),
      accounts: accounts ?? [],
      cards: cards ?? [],
      connections: connections ?? [],
      unreadAlerts: unread ?? 0,
      providerAvailable: Boolean(process.env["PLUGGY_CLIENT_ID"] && process.env["PLUGGY_CLIENT_SECRET"]),
    };
  });

export const financeTransactions = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().max(200).optional(),
        categoryId: z.string().uuid().optional(),
        accountId: z.string().uuid().optional(),
        direction: z.enum(["inflow", "outflow"]).optional(),
        from: z.string().max(10).optional(),
        to: z.string().max(10).optional(),
        order: z.enum(["date", "amount"]).default("date"),
        page: z.number().int().min(0).max(500).default(0),
        pageSize: z.number().int().min(5).max(100).default(25),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    let q = db
      .from("financial_transactions")
      .select("*", { count: "exact" })
      .eq("user_id", context.userId);

    if (data.search) q = q.or(`description.ilike.%${data.search}%,merchant.ilike.%${data.search}%`);
    if (data.categoryId) q = q.eq("category_id", data.categoryId);
    if (data.accountId) q = q.eq("account_id", data.accountId);
    if (data.direction) q = q.eq("direction", data.direction);
    if (data.from) q = q.gte("transaction_date", data.from);
    if (data.to) q = q.lte("transaction_date", data.to);

    const fromIdx = data.page * data.pageSize;
    const { data: rows, count, error } = await q
      .order(data.order === "amount" ? "amount" : "transaction_date", { ascending: false })
      .range(fromIdx, fromIdx + data.pageSize - 1);
    if (error) throw new Error(error.message);

    const { data: cats } = await db
      .from("financial_categories")
      .select("id, name")
      .or(`user_id.is.null,user_id.eq.${context.userId}`);

    return { rows: rows ?? [], total: count ?? 0, categories: cats ?? [] };
  });

export const financeCategories = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("financial_categories")
      .select("id, name, slug, essential")
      .or(`user_id.is.null,user_id.eq.${context.userId}`)
      .order("name");
    return data ?? [];
  });

export const financeSetCategory = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ transactionId: z.string().uuid(), categoryId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: tx } = await db
      .from("financial_transactions")
      .select("id, description, merchant")
      .eq("id", data.transactionId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!tx) throw new Error("TRANSACTION_NOT_FOUND");

    await db
      .from("financial_transactions")
      .update({ category_id: data.categoryId, category_source: "user" })
      .eq("id", tx.id);

    const { learnCorrection } = await import("./categorize.server");
    await learnCorrection(db, context.userId, {
      description: tx.description,
      merchant: tx.merchant,
      categoryId: data.categoryId,
    });
    return { ok: true };
  });

export const financeConnectToken = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ connectionId: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { activeBankingProvider } = await import("./provider/pluggy-adapter.server");
    const provider = activeBankingProvider();
    if (!provider.isConfigured()) return { available: false as const, accessToken: null };

    let itemId: string | undefined;
    if (data.connectionId) {
      const { data: conn } = await context.supabase
        .from("financial_connections")
        .select("provider_item_id")
        .eq("id", data.connectionId)
        .eq("user_id", context.userId)
        .maybeSingle();
      itemId = conn?.provider_item_id ?? undefined;
    }

    try {
      const token = await provider.createConsentToken({ userId: context.userId, itemId });
      return { available: true as const, accessToken: token.accessToken };
    } catch (e) {
      console.warn("[finance-ai] token de consentimento indisponível:", (e as Error).message);
      return { available: false as const, accessToken: null };
    }
  });

export const financeRegisterConnection = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        itemId: z.string().min(3).max(120),
        institutionName: z.string().max(160).optional(),
        consentScopes: z.array(z.string().max(60)).max(20).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { activeBankingProvider } = await import("./provider/pluggy-adapter.server");
    const provider = activeBankingProvider();

    const { data: existing } = await db
      .from("financial_connections")
      .select("id")
      .eq("user_id", context.userId)
      .eq("provider", provider.id)
      .eq("provider_item_id", data.itemId)
      .maybeSingle();

    let connectionId = existing?.id;
    if (!connectionId) {
      const { data: created, error } = await db
        .from("financial_connections")
        .insert({
          user_id: context.userId,
          provider: provider.id,
          provider_item_id: data.itemId,
          institution_name: data.institutionName || "Instituição financeira",
          status: "pending",
          consent_granted_at: new Date().toISOString(),
          consent_scopes: data.consentScopes ?? ["accounts", "transactions", "balances"],
        })
        .select("id")
        .maybeSingle();
      if (error || !created) throw new Error(error?.message ?? "CONNECTION_NOT_CREATED");
      connectionId = created.id;

      try {
        const { enqueueEmailEvent, siteUrl } = await import("@/lib/email/engine.server");
        await enqueueEmailEvent({
          userId: context.userId,
          eventType: "FINANCE_CONNECTION_CREATED",
          referenceId: `connection:${connectionId}`,
          payload: {
            institution: data.institutionName || "Instituição financeira",
            date: new Date().toLocaleDateString("pt-BR"),
            finance_url: `${siteUrl()}/financas`,
          },
        });
      } catch {
        /* e-mail nunca bloqueia a conexão */
      }
    }

    const { syncConnection } = await import("./sync.server");
    const result = await syncConnection(db, context.userId, connectionId);
    return { connectionId, ...result };
  });

export const financeSync = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ connectionId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { syncConnection } = await import("./sync.server");
    const { checkBudgets } = await import("./intelligence.server");
    const result = await syncConnection(context.supabase, context.userId, data.connectionId);
    try {
      await checkBudgets(context.supabase, context.userId);
    } catch {
      /* avisos de orçamento nunca derrubam a sincronização */
    }
    return result;
  });

export const financeDisconnect = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ connectionId: z.string().uuid(), removeData: z.boolean().default(false) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: conn } = await db
      .from("financial_connections")
      .select("id, provider_item_id")
      .eq("id", data.connectionId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!conn) throw new Error("CONNECTION_NOT_FOUND");

    let revoked = false;
    try {
      const { activeBankingProvider } = await import("./provider/pluggy-adapter.server");
      const provider = activeBankingProvider();
      if (conn.provider_item_id && provider.isConfigured()) {
        revoked = (await provider.revoke({ itemId: conn.provider_item_id })).revoked;
      }
    } catch {
      revoked = false;
    }

    await db
      .from("financial_connections")
      .update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("id", conn.id);
    await db.from("financial_accounts").update({ status: "inactive" }).eq("connection_id", conn.id);
    await db.from("financial_cards").update({ status: "inactive" }).eq("connection_id", conn.id);

    if (data.removeData) {
      await db
        .from("financial_transactions")
        .delete()
        .eq("user_id", context.userId)
        .eq("connection_id", conn.id);
    }

    try {
      const { logSecurityAudit } = await import("@/lib/security/audit-log.server");
      await logSecurityAudit({
        actorId: context.userId,
        event: "finance.connection.revoked",
        resource: "financial_connections",
        resourceId: conn.id,
        outcome: "allowed",
        details: { revoked, removeData: data.removeData },
      });
    } catch {
      /* auditoria opcional */
    }

    return { ok: true, revoked };
  });

export const financeAlerts = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("financial_alerts")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const financeMarkAlertRead = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ alertId: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("financial_alerts")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null);
    if (data.alertId) q = q.eq("id", data.alertId);
    await q;
    return { ok: true };
  });

export const financeBudgets = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { budgetStatus } = await import("./intelligence.server");
    return budgetStatus(context.supabase, context.userId);
  });

export const financeSaveBudget = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        categoryId: z.string().uuid(),
        amount: z.number().min(1).max(10_000_000),
        warnAt: z.number().int().min(10).max(99).default(70),
        alertAt: z.number().int().min(20).max(100).default(85),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const payload = {
      user_id: context.userId,
      category_id: data.categoryId,
      amount: data.amount,
      warn_at: data.warnAt,
      alert_at: data.alertAt,
      period: "monthly",
      active: true,
    };
    if (data.id) await db.from("financial_budgets").update(payload).eq("id", data.id).eq("user_id", context.userId);
    else await db.from("financial_budgets").insert(payload);
    return { ok: true };
  });

export const financeDeleteBudget = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("financial_budgets").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });

export const financeGoals = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("financial_goals")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    return data ?? [];
  });

export const financeSaveGoal = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        title: z.string().min(2).max(120),
        targetAmount: z.number().min(1).max(100_000_000),
        monthlyTarget: z.number().min(0).max(10_000_000).optional(),
        savedAmount: z.number().min(0).max(100_000_000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const payload = {
      user_id: context.userId,
      title: data.title,
      target_amount: data.targetAmount,
      monthly_target: data.monthlyTarget ?? null,
      saved_amount: data.savedAmount ?? 0,
      status: "active",
    };
    if (data.id) await db.from("financial_goals").update(payload).eq("id", data.id).eq("user_id", context.userId);
    else await db.from("financial_goals").insert(payload);
    return { ok: true };
  });

export const financePreferences = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { loadPrefs } = await import("./alerts.server");
    return loadPrefs(context.supabase, context.userId);
  });

export const financeSavePreferences = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        new_transaction: z.boolean(),
        pix: z.boolean(),
        unusual_spending: z.boolean(),
        budget: z.boolean(),
        recurring: z.boolean(),
        weekly_summary: z.boolean(),
        monthly_summary: z.boolean(),
        goals: z.boolean(),
        channel_email: z.boolean(),
        channel_internal: z.boolean(),
        min_amount: z.number().min(0).max(1_000_000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("financial_notification_preferences")
      .upsert({ user_id: context.userId, ...data }, { onConflict: "user_id" });
    return { ok: true };
  });

export const financeConsultant = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ question: z.string().max(400).optional(), transactionId: z.string().uuid().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { buildOverview, budgetStatus, deterministicInsights, aiConsultant } = await import("./intelligence.server");
    const db = context.supabase;
    const overview = await buildOverview(db, context.userId, 0);
    const budgets = await budgetStatus(db, context.userId);

    if (overview.txCount === 0) {
      return {
        answer: null,
        insights: deterministicInsights(overview, budgets),
        reason: "Ainda não há movimentações suficientes para uma análise.",
      };
    }

    // Somente agregados. Nenhum dado bancário completo é enviado.
    const aggregates: Record<string, unknown> = {
      periodo: overview.period,
      entradas: overview.income,
      saidas: overview.expense,
      economia: overview.saved,
      movimentacoes: overview.txCount,
      variacao_percentual_vs_periodo_anterior: overview.variation,
      por_categoria: overview.byCategory.slice(0, 8).map((c) => ({
        categoria: c.name,
        total: c.total,
        percentual: Number(c.percentage.toFixed(1)),
      })),
      orcamentos: budgets.map((b) => ({ nome: b.name, usado: b.used, limite: b.amount, percentual: Number(b.percent.toFixed(1)) })),
    };

    if (data.transactionId) {
      const { data: tx } = await db
        .from("financial_transactions")
        .select("amount, direction, description, merchant, transaction_date, kind, payment_method")
        .eq("id", data.transactionId)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (tx) aggregates["movimentacao_em_analise"] = tx;
    }

    const answer = await aiConsultant(aggregates, data.question);
    return {
      answer,
      insights: deterministicInsights(overview, budgets),
      reason: answer ? null : "O consultor com IA está indisponível agora; mostramos a análise determinística.",
    };
  });

export const financeRecurring = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("financial_recurring_transactions")
      .select("*")
      .eq("user_id", context.userId)
      .order("average_amount", { ascending: false })
      .limit(50);
    return data ?? [];
  });

/** Visão operacional do proprietário — somente números agregados. */
export const financeOwnerOps = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { assertOwnerAccess } = await import("@/lib/owner-guard.server");
    await assertOwnerAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const count = async (
      table: "financial_connections" | "financial_accounts" | "financial_transactions" | "financial_alerts" | "financial_sync_events",
      apply?: (q: ReturnType<typeof supabaseAdmin.from>) => unknown,
    ) => {
      let q = supabaseAdmin.from(table).select("id", { count: "exact", head: true }) as never;
      if (apply) q = apply(q as never) as never;
      const { count: c } = (await q) as { count: number | null };
      return c ?? 0;
    };

    const [connections, accounts, transactions, alerts, syncs] = await Promise.all([
      count("financial_connections"),
      count("financial_accounts"),
      count("financial_transactions"),
      count("financial_alerts"),
      count("financial_sync_events"),
    ]);

    const { count: syncErrors } = await supabaseAdmin
      .from("financial_sync_events")
      .select("id", { count: "exact", head: true })
      .eq("status", "failed");

    const { data: activeUsers } = await supabaseAdmin.from("financial_connections").select("user_id");
    const { data: emails } = await supabaseAdmin
      .from("email_events")
      .select("status, event_type")
      .like("event_type", "FINANCE_%")
      .limit(5000);

    const sent = (emails ?? []).filter((e) => e.status === "sent").length;
    const failed = (emails ?? []).filter((e) => e.status === "failed").length;

    return {
      usersWithFinance: new Set((activeUsers ?? []).map((r) => r.user_id)).size,
      connections,
      accounts,
      transactions,
      alerts,
      syncs,
      syncErrors: syncErrors ?? 0,
      emailsSent: sent,
      emailsFailed: failed,
      providerConfigured: Boolean(process.env["PLUGGY_CLIENT_ID"] && process.env["PLUGGY_CLIENT_SECRET"]),
      webhookConfigured: Boolean(process.env["BANKING_WEBHOOK_SECRET"]),
    };
  });
