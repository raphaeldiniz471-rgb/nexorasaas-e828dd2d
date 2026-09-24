/**
 * NEXORA — Financeiro pessoal (contas manuais, lançamentos, rendimento, copiloto).
 * Todas as funções exigem sessão verificada; RLS isola por usuário.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { z } from "zod";
import {
  balanceOn,
  computeYield,
  nextOccurrence,
  parseNaturalEntry,
  round2,
  today,
  type LedgerAccount,
  type LedgerTx,
} from "./ledger";

type Db = { from: (t: string) => any };

const TX_COLS =
  "id, account_id, transfer_account_id, direction, kind, amount, description, merchant, transaction_date, status, recurring, recurrence, source, provider, payment_method, notes, category_id, metadata, created_at";

/** Materializa recorrências vencidas: previsto → ocorrido, e agenda a próxima. Regra válida explícita. */
async function materializeDue(db: Db, userId: string) {
  const t = today();
  const { data: due } = await db
    .from("financial_transactions")
    .select(TX_COLS)
    .eq("user_id", userId)
    .eq("status", "scheduled")
    .lte("transaction_date", t)
    .limit(200);
  for (const row of due ?? []) {
    const { error } = await db
      .from("financial_transactions")
      .update({ status: "posted" })
      .eq("id", row.id)
      .eq("user_id", userId)
      .eq("status", "scheduled");
    if (error) continue;
    const next = row.recurrence ? nextOccurrence(row.transaction_date, row.recurrence) : null;
    if (next) {
      await db.from("financial_transactions").insert({
        user_id: userId,
        account_id: row.account_id,
        transfer_account_id: row.transfer_account_id,
        direction: row.direction,
        kind: row.kind,
        amount: row.amount,
        description: row.description,
        transaction_date: next,
        status: "scheduled",
        recurring: true,
        recurrence: row.recurrence,
        source: "manual",
        provider: "manual",
        payment_method: row.payment_method,
        category_id: row.category_id,
        category_source: "user",
        metadata: { ...(row.metadata ?? {}), generated_from: row.id },
      });
    }
  }
}

function toLedgerAccount(a: any): LedgerAccount {
  return {
    id: a.id,
    initial_balance: Number(a.initial_balance ?? 0),
    initial_balance_date: a.initial_balance_date,
    yield_enabled: !!a.yield_enabled,
    yield_type: a.yield_type,
    cdi_percentage: a.cdi_percentage == null ? null : Number(a.cdi_percentage),
    fixed_rate: a.fixed_rate == null ? null : Number(a.fixed_rate),
  };
}

async function loadState(db: Db, userId: string) {
  await materializeDue(db, userId);
  const t = today();
  const [{ data: accounts }, { data: txs }, { data: cats }, { data: budgets }, { data: goals }] = await Promise.all([
    db.from("financial_accounts").select("*").eq("user_id", userId).eq("balance_source", "manual").order("created_at"),
    db.from("financial_transactions").select(TX_COLS).eq("user_id", userId).order("transaction_date", { ascending: false }).order("created_at", { ascending: false }).limit(2000),
    db.from("financial_categories").select("id, slug, name, user_id").or(`user_id.is.null,user_id.eq.${userId}`).order("name"),
    db.from("financial_budgets").select("*").eq("user_id", userId).eq("active", true),
    db.from("financial_goals").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  const accs = accounts ?? [];
  const all = (txs ?? []) as (LedgerTx & Record<string, any>)[];
  const accIds = new Set(accs.map((a: any) => a.id));
  const own = all.filter((x) => accIds.has(x.account_id) || (x.transfer_account_id && accIds.has(x.transfer_account_id)));

  const earliest = accs.map((a: any) => a.initial_balance_date).filter(Boolean).sort()[0] ?? t;
  const needsCdi = accs.some((a: any) => a.yield_enabled && a.yield_type === "cdi");
  const { loadCdi } = await import("./rates.server");
  const cdi = needsCdi ? await loadCdi(db, earliest) : [];
  const latestCdi = cdi[cdi.length - 1] ?? null;

  const accountViews = accs.map((a: any) => {
    const la = toLedgerAccount(a);
    const balance = balanceOn(la, own, t);
    const y = computeYield(la, own, cdi.map((r) => ({ reference_date: r.reference_date, daily_rate: r.daily_rate })), t);
    return { ...a, estimated_balance: balance, estimated_with_yield: round2(balance + (y.available ? y.total : 0)), yield: y };
  });

  // Snapshot diário (1 linha por conta/dia; upsert idempotente).
  if (accountViews.length) {
    await db.from("financial_snapshots").upsert(
      accountViews.map((a: any) => ({
        user_id: userId,
        account_id: a.id,
        snapshot_date: t,
        balance: a.estimated_with_yield,
        yield_accrued: a.yield.available ? a.yield.total : 0,
      })),
      { onConflict: "account_id,snapshot_date" },
    );
  }

  const catById = new Map((cats ?? []).map((c: any) => [c.id, c]));
  const month = t.slice(0, 7);
  const posted = own.filter((x) => x.status === "posted" && x.kind !== "transfer");
  const monthTx = posted.filter((x) => x.transaction_date.startsWith(month) && x.transaction_date <= t);
  const monthIn = round2(monthTx.filter((x) => x.direction === "inflow").reduce((s, x) => s + Number(x.amount), 0));
  const monthOut = round2(monthTx.filter((x) => x.direction === "outflow").reduce((s, x) => s + Number(x.amount), 0));
  const byCat = new Map<string, number>();
  for (const x of monthTx.filter((x) => x.direction === "outflow")) {
    const k = x.category_id ?? "none";
    byCat.set(k, (byCat.get(k) ?? 0) + Number(x.amount));
  }
  const categorySpend = [...byCat.entries()]
    .map(([id, total]) => ({ id, name: (catById.get(id) as any)?.name ?? "Sem categoria", total: round2(total) }))
    .sort((a, b) => b.total - a.total);

  const budgetViews = (budgets ?? []).map((b: any) => {
    const spent = round2(byCat.get(b.category_id) ?? 0);
    const pct = Number(b.amount) > 0 ? Math.round((spent / Number(b.amount)) * 100) : 0;
    return { ...b, category_name: (catById.get(b.category_id) as any)?.name ?? "Categoria", spent, pct };
  });

  const scheduled = own.filter((x) => x.status === "scheduled").sort((a, b) => a.transaction_date.localeCompare(b.transaction_date));
  const upcomingOut = round2(scheduled.filter((x) => x.direction === "outflow" && x.kind !== "transfer" && x.transaction_date.slice(0, 7) === month).reduce((s, x) => s + Number(x.amount), 0));

  // Mês anterior para comparação (somente se houver dados).
  const pd = new Date(t + "T12:00:00Z");
  pd.setUTCMonth(pd.getUTCMonth() - 1);
  const prevMonth = pd.toISOString().slice(0, 7);
  const prevOut = round2(posted.filter((x) => x.direction === "outflow" && x.transaction_date.startsWith(prevMonth)).reduce((s, x) => s + Number(x.amount), 0));

  const totalBalance = round2(accountViews.reduce((s: number, a: any) => s + a.estimated_with_yield, 0));
  const insights = buildInsights({ monthIn, monthOut, prevOut, categorySpend, budgetViews, goals: goals ?? [], upcomingOut, totalBalance, scheduled });

  return {
    today: t,
    accounts: accountViews,
    totalBalance,
    transactions: own.slice(0, 500).map((x) => ({ ...x, category_name: (catById.get(x.category_id) as any)?.name ?? null })),
    categories: cats ?? [],
    budgets: budgetViews,
    goals: goals ?? [],
    month: { income: monthIn, expense: monthOut, prevExpense: prevOut, upcomingExpense: upcomingOut, categorySpend },
    cdi: latestCdi ? { reference_date: latestCdi.reference_date, annual_rate: latestCdi.annual_rate, source: latestCdi.source, fetched_at: latestCdi.fetched_at } : null,
    insights,
  };
}

type Insight = { id: string; level: "alert" | "warn" | "info" | "good"; title: string; text: string; ask: string };

function buildInsights(p: {
  monthIn: number; monthOut: number; prevOut: number;
  categorySpend: { name: string; total: number }[];
  budgetViews: any[]; goals: any[]; upcomingOut: number; totalBalance: number; scheduled: any[];
}): Insight[] {
  const out: Insight[] = [];
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  for (const b of p.budgetViews) {
    if (b.pct >= 100) out.push({ id: `b-${b.id}`, level: "alert", title: `Orçamento de ${b.category_name} estourado`, text: `${brl(b.spent)} de ${brl(Number(b.amount))} (${b.pct}%).`, ask: `Como está meu orçamento de ${b.category_name}?` });
    else if (b.pct >= Number(b.warn_at ?? 70)) out.push({ id: `b-${b.id}`, level: "warn", title: `${b.category_name}: ${b.pct}% do orçamento`, text: `Restam ${brl(Number(b.amount) - b.spent)} neste mês.`, ask: `Quanto ainda posso gastar em ${b.category_name}?` });
  }
  if (p.upcomingOut > 0) out.push({ id: "upcoming", level: "info", title: "Despesas previstas neste mês", text: `${brl(p.upcomingOut)} ainda vão sair (recorrências agendadas).`, ask: "Quais despesas previstas eu tenho?" });
  if (p.prevOut > 0 && p.monthOut > p.prevOut * 1.15) out.push({ id: "rise", level: "warn", title: "Gastos acima do mês passado", text: `${brl(p.monthOut)} até agora contra ${brl(p.prevOut)} no mês anterior.`, ask: "Por que meus gastos aumentaram?" });
  const top = p.categorySpend[0];
  if (top && p.monthOut > 0 && top.total / p.monthOut >= 0.35) out.push({ id: "top", level: "info", title: `${top.name} concentra seus gastos`, text: `${Math.round((top.total / p.monthOut) * 100)}% das saídas do mês.`, ask: "Onde estou gastando mais?" });
  if (p.monthIn > 0 && p.monthIn > p.monthOut) out.push({ id: "save", level: "good", title: "Sobra no mês", text: `Entradas superam saídas em ${brl(p.monthIn - p.monthOut)}.`, ask: "Como posso usar essa sobra?" });
  for (const g of p.goals.filter((g) => g.status === "active").slice(0, 2)) {
    const pct = Number(g.target_amount) > 0 ? Math.round((Number(g.saved_amount) / Number(g.target_amount)) * 100) : 0;
    out.push({ id: `g-${g.id}`, level: "info", title: `Objetivo: ${g.title}`, text: `${pct}% concluído (${brl(Number(g.saved_amount))} de ${brl(Number(g.target_amount))}).`, ask: `Como está meu objetivo ${g.title}?` });
  }
  return out.slice(0, 6);
}

export const personalFinanceState = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => loadState(context.supabase as unknown as Db, context.userId));

export const personalCreateAccount = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        bankName: z.string().trim().min(1).max(80),
        holderName: z.string().trim().min(1).max(120),
        initialBalance: z.number().min(-100_000_000).max(1_000_000_000),
        yieldEnabled: z.boolean(),
        yieldType: z.enum(["cdi", "fixed", "other"]).nullable(),
        cdiPercentage: z.number().min(1).max(500).nullable(),
        fixedRate: z.number().min(0.01).max(100).nullable(),
        yieldNote: z.string().max(200).nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("financial_accounts")
      .insert({
        user_id: context.userId,
        name: data.bankName,
        institution_name: data.bankName,
        holder_name: data.holderName,
        initial_balance: data.initialBalance,
        initial_balance_date: today(),
        balance: data.initialBalance,
        balance_source: "manual",
        kind: "checking",
        yield_enabled: data.yieldEnabled,
        yield_type: data.yieldEnabled ? data.yieldType : null,
        cdi_percentage: data.yieldEnabled && data.yieldType === "cdi" ? data.cdiPercentage : null,
        fixed_rate: data.yieldEnabled && data.yieldType === "fixed" ? data.fixedRate : null,
        yield_note: data.yieldEnabled ? data.yieldNote : null,
      })
      .select("id")
      .single();
    if (error) throw new Error("Não foi possível criar a conta.");
    return { id: row.id as string };
  });

export const personalAddEntry = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        accountId: z.string().uuid(),
        type: z.enum(["inflow", "outflow", "transfer"]),
        amount: z.number().positive().max(1_000_000_000),
        description: z.string().trim().min(1).max(160),
        categoryId: z.string().uuid().nullable(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        paymentMethod: z.string().max(40).nullable(),
        recurrence: z.enum(["none", "weekly", "monthly", "yearly"]),
        notes: z.string().max(500).nullable(),
        toAccountId: z.string().uuid().nullable().optional(),
        origin: z.enum(["form", "natural"]).default("form"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const ids = [data.accountId, ...(data.type === "transfer" && data.toAccountId ? [data.toAccountId] : [])];
    const { data: owned } = await db.from("financial_accounts").select("id").eq("user_id", context.userId).in("id", ids);
    if ((owned ?? []).length !== ids.length) throw new Error("Conta não encontrada.");
    if (data.type === "transfer" && (!data.toAccountId || data.toAccountId === data.accountId))
      throw new Error("Escolha outra conta de destino.");
    const t = today();
    const future = data.date > t;
    const amount = round2(data.amount);
    const { data: row, error } = await db
      .from("financial_transactions")
      .insert({
        user_id: context.userId,
        account_id: data.accountId,
        transfer_account_id: data.type === "transfer" ? data.toAccountId : null,
        direction: data.type === "inflow" ? "inflow" : "outflow",
        kind: data.type === "transfer" ? "transfer" : data.type === "inflow" ? "income" : "expense",
        amount,
        description: data.description,
        transaction_date: data.date,
        status: future ? "scheduled" : "posted",
        recurring: data.recurrence !== "none",
        recurrence: data.recurrence === "none" ? null : data.recurrence,
        source: "manual",
        provider: "manual",
        payment_method: data.paymentMethod,
        category_id: data.categoryId,
        category_source: "user",
        notes: data.notes,
        metadata: { origin: data.origin },
      })
      .select("id")
      .single();
    if (error) throw new Error("Não foi possível salvar o lançamento.");
    // Recorrência já ocorrida: agenda a próxima ocorrência como prevista.
    if (!future && data.recurrence !== "none") {
      const next = nextOccurrence(data.date, data.recurrence);
      if (next)
        await db.from("financial_transactions").insert({
          user_id: context.userId, account_id: data.accountId, transfer_account_id: data.type === "transfer" ? data.toAccountId : null,
          direction: data.type === "inflow" ? "inflow" : "outflow",
          kind: data.type === "transfer" ? "transfer" : data.type === "inflow" ? "income" : "expense",
          amount, description: data.description, transaction_date: next, status: "scheduled", recurring: true,
          recurrence: data.recurrence, source: "manual", provider: "manual", payment_method: data.paymentMethod,
          category_id: data.categoryId, category_source: "user", metadata: { origin: data.origin, generated_from: row.id },
        });
    }
    const state = await loadState(db as unknown as Db, context.userId);
    return { id: row.id as string, scheduled: future, state };
  });

export const personalDeleteEntry = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("financial_transactions").delete().eq("id", data.id).eq("user_id", context.userId).eq("source", "manual");
    return { ok: true };
  });

export const personalSaveGoal = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      title: z.string().trim().min(2).max(120),
      targetAmount: z.number().positive().max(1_000_000_000),
      savedAmount: z.number().min(0).max(1_000_000_000),
      monthlyTarget: z.number().min(0).max(100_000_000).nullable(),
      deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("financial_goals").insert({
      user_id: context.userId, title: data.title, target_amount: data.targetAmount, saved_amount: data.savedAmount,
      monthly_target: data.monthlyTarget, deadline: data.deadline, status: "active",
    });
    if (error) throw new Error("Não foi possível salvar o objetivo.");
    return { ok: true };
  });

export const personalParseEntry = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ text: z.string().min(1).max(300) }).parse(d))
  .handler(async ({ data }) => ({ parsed: parseNaturalEntry(data.text) }));

/** Copiloto financeiro: responde apenas com os dados do próprio usuário. Sem IA externa. */
export const personalCopilot = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ question: z.string().trim().min(1).max(600) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await loadState(context.supabase as unknown as Db, context.userId);
    const { answerCopilot } = await import("./copilot");
    return answerCopilot(data.question, s as any);
  });

/** Aplica à conta principal as transações lidas de um documento já avaliado (idempotente por documento). */
export const personalImportDocument = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ documentId: z.string().uuid(), accountId: z.string().uuid().nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: accs } = await db.from("financial_accounts").select("id").eq("user_id", context.userId).eq("balance_source", "manual").order("created_at");
    const accountId = data.accountId && (accs ?? []).some((a: any) => a.id === data.accountId) ? data.accountId : (accs ?? [])[0]?.id;
    if (!accountId) throw new Error("NO_ACCOUNT");
    const { data: an } = await db.from("finance_analyses").select("analysis_result").eq("user_id", context.userId).eq("document_id", data.documentId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const txs: any[] = (an?.analysis_result as any)?.transactions ?? [];
    if (!txs.length) throw new Error("NO_VERIFIABLE_DATA");
    const prefix = `doc:${data.documentId}:`;
    const { data: existing } = await db.from("financial_transactions").select("external_transaction_id").eq("user_id", context.userId).eq("provider", "document").like("external_transaction_id", `${prefix}%`);
    const have = new Set((existing ?? []).map((r: any) => r.external_transaction_id));
    const rows = txs
      .map((t, i) => ({ t, key: `${prefix}${i}` }))
      .filter(({ t, key }) => !have.has(key) && (t.direction === "credit" || t.direction === "debit") && Number(t.amount) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(String(t.date)))
      .map(({ t, key }) => {
        const inflow = t.direction === "credit";
        const internal = t.flow_type === "INTERNAL_TRANSFER";
        return {
          user_id: context.userId, account_id: accountId, provider: "document", source: "import",
          external_transaction_id: key, direction: inflow ? "inflow" : "outflow",
          kind: internal ? "transfer" : inflow ? "income" : "expense",
          amount: round2(Math.abs(Number(t.amount))), description: String(t.description ?? "").slice(0, 160) || "Lançamento importado",
          merchant: t.merchant ?? null, transaction_date: t.date, status: "posted", category_source: "auto",
          payment_method: t.payment_method ?? null, metadata: { origin: "document", document_id: data.documentId, source_page: t.source_page ?? null },
        };
      });
    if (rows.length) {
      const { error } = await db.from("financial_transactions").insert(rows);
      if (error) throw new Error("Não foi possível aplicar o documento à conta.");
    }
    const state = await loadState(db as unknown as Db, context.userId);
    return { imported: rows.length, skipped: txs.length - rows.length, state };
  });
