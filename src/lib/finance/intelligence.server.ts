/**
 * NEXORA FINANCE AI — motor de inteligência.
 * Critérios explícitos e auditáveis. Hipótese nunca é apresentada como fato.
 * A IA recebe SOMENTE agregados (totais por categoria, variações, período).
 */
import type { Db } from "./categorize.server";
import { signatureOf } from "./categorize.server";
import { brl, loadPrefs, raiseAlert } from "./alerts.server";

export type Period = { start: string; end: string };

export function monthPeriod(offset = 0): Period {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset + 1, 0));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export type Overview = {
  period: Period;
  income: number;
  expense: number;
  saved: number;
  txCount: number;
  balance: number | null;
  byCategory: { name: string; total: number; percentage: number }[];
  timeline: { date: string; amount: number }[];
  previous: { income: number; expense: number };
  variation: number | null;
};

export async function buildOverview(db: Db, userId: string, offset = 0): Promise<Overview> {
  const period = monthPeriod(offset);
  const prev = monthPeriod(offset - 1);

  const [{ data: rows }, { data: prevRows }, { data: accounts }, { data: cats }] = await Promise.all([
    db
      .from("financial_transactions")
      .select("amount, direction, transaction_date, category_id")
      .eq("user_id", userId)
      .gte("transaction_date", period.start)
      .lte("transaction_date", period.end),
    db
      .from("financial_transactions")
      .select("amount, direction")
      .eq("user_id", userId)
      .gte("transaction_date", prev.start)
      .lte("transaction_date", prev.end),
    db.from("financial_accounts").select("balance").eq("user_id", userId).eq("status", "active"),
    db.from("financial_categories").select("id, name").or(`user_id.is.null,user_id.eq.${userId}`),
  ]);

  const catName = new Map((cats ?? []).map((c) => [c.id, c.name]));
  const list = rows ?? [];
  const income = list.filter((r) => r.direction === "inflow").reduce((s, r) => s + Number(r.amount), 0);
  const expense = list.filter((r) => r.direction === "outflow").reduce((s, r) => s + Number(r.amount), 0);

  const byCat = new Map<string, number>();
  for (const r of list) {
    if (r.direction !== "outflow") continue;
    const name = (r.category_id && catName.get(r.category_id)) || "Não categorizado";
    byCat.set(name, (byCat.get(name) ?? 0) + Number(r.amount));
  }
  const byCategory = [...byCat.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, total]) => ({ name, total, percentage: expense > 0 ? (total / expense) * 100 : 0 }));

  const byDay = new Map<string, number>();
  for (const r of list) {
    if (r.direction !== "outflow") continue;
    byDay.set(r.transaction_date, (byDay.get(r.transaction_date) ?? 0) + Number(r.amount));
  }
  const timeline = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, amount]) => ({ date, amount }));

  const prevIncome = (prevRows ?? []).filter((r) => r.direction === "inflow").reduce((s, r) => s + Number(r.amount), 0);
  const prevExpense = (prevRows ?? []).filter((r) => r.direction === "outflow").reduce((s, r) => s + Number(r.amount), 0);

  const balances = (accounts ?? []).map((a) => (a.balance == null ? null : Number(a.balance))).filter((v) => v != null) as number[];

  return {
    period,
    income,
    expense,
    saved: income - expense,
    txCount: list.length,
    balance: balances.length ? balances.reduce((a, b) => a + b, 0) : null,
    byCategory,
    timeline,
    previous: { income: prevIncome, expense: prevExpense },
    variation: prevExpense > 0 ? ((expense - prevExpense) / prevExpense) * 100 : null,
  };
}

export type BudgetStatus = {
  id: string;
  name: string;
  amount: number;
  used: number;
  remaining: number;
  percent: number;
  level: "ok" | "warn" | "alert" | "exceeded";
};

export async function budgetStatus(db: Db, userId: string): Promise<BudgetStatus[]> {
  const period = monthPeriod(0);
  const [{ data: budgets }, { data: rows }, { data: cats }] = await Promise.all([
    db.from("financial_budgets").select("*").eq("user_id", userId).eq("active", true),
    db
      .from("financial_transactions")
      .select("amount, category_id, direction")
      .eq("user_id", userId)
      .eq("direction", "outflow")
      .gte("transaction_date", period.start)
      .lte("transaction_date", period.end),
    db.from("financial_categories").select("id, name").or(`user_id.is.null,user_id.eq.${userId}`),
  ]);

  const catName = new Map((cats ?? []).map((c) => [c.id, c.name]));
  const used = new Map<string, number>();
  for (const r of rows ?? []) {
    if (!r.category_id) continue;
    used.set(r.category_id, (used.get(r.category_id) ?? 0) + Number(r.amount));
  }

  return (budgets ?? []).map((b) => {
    const amount = Number(b.amount);
    const spent = b.category_id ? used.get(b.category_id) ?? 0 : 0;
    const percent = amount > 0 ? (spent / amount) * 100 : 0;
    const level: BudgetStatus["level"] =
      percent >= 100 ? "exceeded" : percent >= (b.alert_at ?? 85) ? "alert" : percent >= (b.warn_at ?? 70) ? "warn" : "ok";
    return {
      id: b.id,
      name: b.name || (b.category_id ? catName.get(b.category_id) ?? "Categoria" : "Orçamento"),
      amount,
      used: spent,
      remaining: Math.max(0, amount - spent),
      percent,
      level,
    };
  });
}

/** Avisos de orçamento — idempotentes por faixa e mês. */
export async function checkBudgets(db: Db, userId: string): Promise<number> {
  const prefs = await loadPrefs(db, userId);
  const list = await budgetStatus(db, userId);
  const month = monthPeriod(0).start.slice(0, 7);
  let raised = 0;
  for (const b of list) {
    if (b.level === "ok") continue;
    const exceeded = b.level === "exceeded";
    const ok = await raiseAlert(db, prefs, {
      userId,
      prefKey: "budget",
      alertType: exceeded ? "budget_exceeded" : "budget_near",
      priority: exceeded ? "high" : "normal",
      title: exceeded ? "Orçamento atingido" : "Orçamento próximo do limite",
      message: `${b.name}: ${brl(b.used)} de ${brl(b.amount)} (${b.percent.toFixed(0)}%).`,
      dedupeKey: `budget:${b.id}:${b.level}:${month}`,
      budgetId: b.id,
      email: {
        eventType: exceeded ? "FINANCE_BUDGET_EXCEEDED" : "FINANCE_BUDGET_NEAR",
        vars: { category: b.name, used: brl(b.used), budget: brl(b.amount), percent: `${b.percent.toFixed(0)}%` },
      },
    });
    if (ok) raised++;
  }
  return raised;
}

/**
 * Detecção de padrões. Critérios:
 * - recorrência: mesma assinatura em 3+ meses distintos (hipótese);
 * - gasto fora do padrão: 2,5× a média da categoria nos 90 dias.
 */
export async function detectPatterns(db: Db, userId: string): Promise<{ recurring: number; unusual: number }> {
  const since = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
  const { data: rows } = await db
    .from("financial_transactions")
    .select("id, amount, description, merchant, transaction_date, direction, category_id")
    .eq("user_id", userId)
    .eq("direction", "outflow")
    .gte("transaction_date", since)
    .order("transaction_date", { ascending: false })
    .limit(3000);

  const list = rows ?? [];
  const prefs = await loadPrefs(db, userId);
  const groups = new Map<string, { months: Set<string>; total: number; count: number; last: string; desc: string; cat: string | null }>();

  for (const r of list) {
    const sig = signatureOf(r.description, r.merchant);
    if (!sig) continue;
    const g = groups.get(sig) ?? { months: new Set<string>(), total: 0, count: 0, last: r.transaction_date, desc: r.description, cat: r.category_id };
    g.months.add(r.transaction_date.slice(0, 7));
    g.total += Number(r.amount);
    g.count++;
    if (r.transaction_date > g.last) g.last = r.transaction_date;
    groups.set(sig, g);
  }

  let recurring = 0;
  for (const [sig, g] of groups) {
    if (g.months.size < 3) continue;
    const avg = g.total / g.count;
    const { data: existing } = await db
      .from("financial_recurring_transactions")
      .select("id")
      .eq("user_id", userId)
      .eq("signature", sig)
      .maybeSingle();
    const payload = {
      user_id: userId,
      signature: sig,
      description: g.desc,
      category_id: g.cat,
      average_amount: Number(avg.toFixed(2)),
      occurrences: g.count,
      frequency: "monthly",
      last_seen: g.last,
      confidence: "hypothesis",
    };
    if (existing) await db.from("financial_recurring_transactions").update(payload).eq("id", existing.id);
    else await db.from("financial_recurring_transactions").insert({ ...payload, first_seen: g.last });
    recurring++;

    await raiseAlert(db, prefs, {
      userId,
      prefKey: "recurring",
      alertType: "recurring_charge",
      title: "Possível cobrança recorrente identificada",
      message: `${g.desc} aparece em ${g.months.size} meses, com valor médio de ${brl(avg)}.`,
      dedupeKey: `recurring:${sig}:${g.months.size}`,
      metadata: { occurrences: g.count, average: avg },
      email: {
        eventType: "FINANCE_RECURRING_CHARGE",
        vars: {
          description: g.desc,
          amount: brl(avg),
          occurrences: String(g.count),
          date: g.last.split("-").reverse().join("/"),
        },
      },
    });
  }

  // Gasto fora do padrão por categoria.
  const byCat = new Map<string, number[]>();
  for (const r of list) {
    const key = r.category_id ?? "none";
    const arr = byCat.get(key) ?? [];
    arr.push(Number(r.amount));
    byCat.set(key, arr);
  }
  let unusual = 0;
  const recent = list.filter((r) => r.transaction_date >= new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10));
  for (const r of recent) {
    const arr = byCat.get(r.category_id ?? "none") ?? [];
    if (arr.length < 6) continue;
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    if (Number(r.amount) < avg * 2.5) continue;
    const ok = await raiseAlert(db, prefs, {
      userId,
      prefKey: "unusual_spending",
      alertType: "unusual_spending",
      priority: "high",
      title: "Possível gasto fora do padrão",
      message: `${r.description} — ${brl(Number(r.amount))}, acima da média recente (${brl(avg)}).`,
      dedupeKey: `unusual:${r.id}`,
      transactionId: r.id,
      metadata: { average: avg },
      email: {
        eventType: "FINANCE_UNUSUAL_SPENDING",
        vars: {
          amount: brl(Number(r.amount)),
          category: "categoria acompanhada",
          average: brl(avg),
          date: r.transaction_date.split("-").reverse().join("/"),
        },
      },
    });
    if (ok) unusual++;
  }

  return { recurring, unusual };
}

/** Insights determinísticos (sempre disponíveis, mesmo sem IA). */
export function deterministicInsights(overview: Overview, budgets: BudgetStatus[]): {
  title: string;
  body: string;
  evidence: string;
  confidence: "fact" | "hypothesis";
}[] {
  const out: { title: string; body: string; evidence: string; confidence: "fact" | "hypothesis" }[] = [];
  if (overview.txCount === 0) {
    out.push({
      title: "Ainda não há movimentações neste período",
      body: "Conecte uma conta ou importe um documento para que a Nexora possa analisar seus dados.",
      evidence: "Nenhuma movimentação registrada no período.",
      confidence: "fact",
    });
    return out;
  }
  out.push({
    title: overview.saved >= 0 ? "Seu fluxo do período está positivo" : "Suas saídas superaram as entradas",
    body:
      overview.saved >= 0
        ? `Entraram ${brl(overview.income)} e saíram ${brl(overview.expense)}, sobrando ${brl(overview.saved)}.`
        : `Entraram ${brl(overview.income)} e saíram ${brl(overview.expense)}, um resultado de ${brl(overview.saved)}.`,
    evidence: `${overview.txCount} movimentações entre ${overview.period.start} e ${overview.period.end}.`,
    confidence: "fact",
  });
  if (overview.variation != null && Math.abs(overview.variation) >= 10) {
    out.push({
      title: overview.variation > 0 ? "Seus gastos aumentaram em relação ao mês anterior" : "Seus gastos caíram em relação ao mês anterior",
      body: `Variação de ${overview.variation.toFixed(0)}% comparando com o período anterior do seu próprio histórico.`,
      evidence: `Período atual ${brl(overview.expense)} · anterior ${brl(overview.previous.expense)}.`,
      confidence: "fact",
    });
  }
  const top = overview.byCategory[0];
  if (top && top.percentage >= 35) {
    out.push({
      title: `Concentração de gastos em ${top.name}`,
      body: `Esta categoria representa ${top.percentage.toFixed(0)}% das suas saídas do período. Pode valer uma revisão.`,
      evidence: `${brl(top.total)} de ${brl(overview.expense)} em saídas.`,
      confidence: "hypothesis",
    });
  }
  for (const b of budgets.filter((x) => x.level !== "ok")) {
    out.push({
      title: b.level === "exceeded" ? `Orçamento de ${b.name} atingido` : `Orçamento de ${b.name} próximo do limite`,
      body: `Você usou ${brl(b.used)} do orçamento de ${brl(b.amount)} (${b.percent.toFixed(0)}%).`,
      evidence: "Soma das saídas da categoria no mês atual.",
      confidence: "fact",
    });
  }
  return out;
}

/**
 * Consultor com IA. Recebe apenas agregados. Sem chave configurada ou em
 * caso de falha, devolve null e a interface usa os insights determinísticos.
 */
export async function aiConsultant(
  aggregates: Record<string, unknown>,
  question?: string,
): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        stream: true,
        reasoning: { effort: "low", summary: "auto" },
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text:
                  "Você é o consultor financeiro da Nexora. Responda em português do Brasil, em no máximo 5 frases curtas. " +
                  "Use SOMENTE os agregados fornecidos. Nunca invente valores, transações ou saldos. " +
                  "Quando algo for hipótese, diga que é hipótese. Não recomende produtos financeiros e não decida pelo usuário. " +
                  "Sempre cite o dado que originou a observação.",
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text:
                  `Agregados: ${JSON.stringify(aggregates)}\n` +
                  (question ? `Pergunta: ${question}` : "Analise o período e destaque o que merece atenção."),
              },
            ],
          },
        ],
      }),
    });
    if (!res.ok || !res.body) return null;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let text = "";
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const evt = JSON.parse(raw) as { type?: string; delta?: string; response?: { output_text?: string } };
          if (evt.type === "response.output_text.delta" && typeof evt.delta === "string") text += evt.delta;
          else if (evt.type === "response.completed" && evt.response?.output_text) text = evt.response.output_text;
        } catch {
          /* linha parcial */
        }
      }
    }
    return text.trim() || null;
  } catch (e) {
    console.warn("[finance-ai] consultor indisponível:", (e as Error).message);
    return null;
  }
}
