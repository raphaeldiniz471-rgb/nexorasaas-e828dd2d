/**
 * NEXORA ASSISTANT — RECUPERAÇÃO DE EVIDÊNCIAS (server-only).
 *
 * Busca apenas os dados necessários para a intenção detectada, direto do banco
 * do usuário autenticado (RLS aplicada), e calcula agregados de forma
 * DETERMINÍSTICA. Nenhum número apresentado ao usuário é gerado por texto.
 *
 * Hierarquia de confiança:
 *  NÍVEL 1 — banco da Nexora (este módulo)
 *  NÍVEL 2 — dado informado pelo usuário na conversa
 *  NÍVEL 3 — fonte externa autorizada
 *  NÍVEL 4 — conhecimento geral
 *  NÍVEL 5 — inferência
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { ResolvedIntent } from "./context";

export type EvidenceFact = {
  key: string;
  label: string;
  value: string;
  /** números autorizados a aparecer na resposta final */
  numbers: number[];
  tier: 1 | 2 | 3 | 4 | 5;
  source: string;
};

export type EvidenceBundle = {
  now: string;
  timeZone: string;
  period: { label: string; start: string; end: string; assumed: boolean } | null;
  facts: EvidenceFact[];
  /** dados brutos resumidos para raciocínio do gerador */
  data: Record<string, unknown>;
  /** dados obrigatórios que não existem */
  missing: string[];
  /** resposta determinística quando a pergunta é puramente numérica */
  deterministicAnswer: string | null;
  hasAnyData: boolean;
};

type Client = SupabaseClient<Database>;

const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

const round2 = (n: number) => Math.round(n * 100) / 100;

async function loadFinance(supabase: Client, start: string, end: string) {
  const [txs, cats] = await Promise.all([
    supabase
      .from("financial_transactions" as never)
      .select("amount,direction,description,merchant,transaction_date,category_id,status")
      .gte("transaction_date", start)
      .lte("transaction_date", end)
      .neq("status", "canceled")
      .limit(2000),
    supabase.from("financial_categories" as never).select("id,slug,name").limit(400),
  ]);
  const catById = new Map<string, { slug: string; name: string }>();
  for (const c of (cats.data ?? []) as Array<{ id: string; slug: string; name: string }>) {
    catById.set(c.id, { slug: c.slug, name: c.name });
  }
  const rows = ((txs.data ?? []) as Array<{
    amount: string | number;
    direction: string;
    description: string | null;
    merchant: string | null;
    transaction_date: string;
    category_id: string | null;
  }>).map((r) => {
    const cat = r.category_id ? catById.get(r.category_id) : undefined;
    return {
      amount: round2(Math.abs(Number(r.amount))),
      direction: r.direction === "inflow" ? "inflow" : "outflow",
      description: r.description ?? r.merchant ?? "",
      date: r.transaction_date,
      categorySlug: cat?.slug ?? null,
      categoryName: cat?.name ?? "Sem categoria",
    };
  });
  return rows;
}

/** Soma determinística por direção e categoria. */
export function aggregate(
  rows: Array<{ amount: number; direction: string; categorySlug: string | null; categoryName: string }>,
  categories: string[],
) {
  const scoped = categories.length
    ? rows.filter((r) => r.categorySlug && categories.includes(r.categorySlug))
    : rows;
  const outflow = round2(scoped.filter((r) => r.direction === "outflow").reduce((s, r) => s + r.amount, 0));
  const inflow = round2(scoped.filter((r) => r.direction === "inflow").reduce((s, r) => s + r.amount, 0));
  const byCategory = new Map<string, number>();
  for (const r of scoped) {
    if (r.direction !== "outflow") continue;
    byCategory.set(r.categoryName, round2((byCategory.get(r.categoryName) ?? 0) + r.amount));
  }
  const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return { count: scoped.length, outflow, inflow, net: round2(inflow - outflow), top };
}

export async function gatherEvidence(
  supabase: Client,
  resolved: ResolvedIntent,
  now: Date,
  timeZone = "America/Sao_Paulo",
): Promise<EvidenceBundle> {
  const facts: EvidenceFact[] = [];
  const data: Record<string, unknown> = {};
  const missing: string[] = [];
  let deterministicAnswer: string | null = null;

  const period = resolved.temporal
    ? {
        label: resolved.temporal.label,
        start: resolved.temporal.start,
        end: resolved.temporal.end,
        assumed: resolved.temporal.source === "default",
      }
    : null;

  const need = new Set(resolved.analysis.requiredData);
  if (["finance_spend_query", "finance_income_query", "finance_balance_query", "finance_analysis", "purchase_advice"].includes(resolved.intent))
    need.add("finance_transactions");

  if (need.has("finance_transactions") && period) {
    const rows = await loadFinance(supabase, period.start, period.end);
    const agg = aggregate(rows, resolved.categories);
    data.finance = {
      period,
      categoriesFilter: resolved.categories,
      transactions: agg.count,
      totalOutflow: agg.outflow,
      totalInflow: agg.inflow,
      net: agg.net,
      topCategories: agg.top.map(([name, total]) => ({ name, total })),
      recent: rows.slice(-12),
    };
    if (agg.count === 0) {
      missing.push("transações financeiras no período consultado");
    } else {
      facts.push({
        key: "finance.outflow",
        label: `Saídas em ${period.label}`,
        value: money(agg.outflow),
        numbers: [agg.outflow],
        tier: 1,
        source: "financial_transactions",
      });
      facts.push({
        key: "finance.inflow",
        label: `Entradas em ${period.label}`,
        value: money(agg.inflow),
        numbers: [agg.inflow],
        tier: 1,
        source: "financial_transactions",
      });
      facts.push({
        key: "finance.net",
        label: `Resultado em ${period.label}`,
        value: money(agg.net),
        numbers: [agg.net],
        tier: 1,
        source: "financial_transactions",
      });
      facts.push({
        key: "finance.count",
        label: "Transações consideradas",
        value: String(agg.count),
        numbers: [agg.count],
        tier: 1,
        source: "financial_transactions",
      });
      for (const [name, total] of agg.top) {
        facts.push({
          key: `finance.category.${name}`,
          label: `Gasto em ${name} (${period.label})`,
          value: money(total),
          numbers: [total],
          tier: 1,
          source: "financial_transactions",
        });
      }

      const scopeLabel = resolved.categories.length ? ` em ${agg.top[0]?.[0] ?? resolved.categories[0]}` : "";
      if (resolved.intent === "finance_spend_query") {
        deterministicAnswer =
          `Você gastou ${money(agg.outflow)}${scopeLabel} em ${period.label}` +
          (period.assumed ? " (considerei o mês atual)" : "") +
          `, somando ${agg.count} lançamento(s).` +
          (agg.top.length > 1 ? ` Maior categoria: ${agg.top[0]![0]} com ${money(agg.top[0]![1])}.` : "");
      } else if (resolved.intent === "finance_income_query") {
        deterministicAnswer = `Suas entradas em ${period.label} somam ${money(agg.inflow)} em ${agg.count} lançamento(s).`;
      } else if (resolved.intent === "finance_balance_query") {
        deterministicAnswer = `Em ${period.label}: entradas ${money(agg.inflow)}, saídas ${money(agg.outflow)}, resultado ${money(agg.net)}.`;
      }
    }
  }

  if (need.has("appointments")) {
    const startIso = new Date(now.getTime() - 7 * 864e5).toISOString();
    const endIso = new Date(now.getTime() + 21 * 864e5).toISOString();
    const r = await supabase
      .from("appointments")
      .select("title,starts_at,status,priority")
      .gte("starts_at", startIso)
      .lte("starts_at", endIso)
      .order("starts_at", { ascending: true })
      .limit(50);
    const rows = r.data ?? [];
    data.appointments = rows;
    if (rows.length === 0) missing.push("compromissos na agenda");
    else
      facts.push({
        key: "appointments.count",
        label: "Compromissos entre -7 e +21 dias",
        value: String(rows.length),
        numbers: [rows.length],
        tier: 1,
        source: "appointments",
      });
  }

  if (need.has("projects")) {
    const r = await supabase.from("projects").select("title,status,progress").limit(50);
    const rows = r.data ?? [];
    data.projects = rows;
    if (rows.length === 0) missing.push("projetos cadastrados");
    else
      facts.push({
        key: "projects.count",
        label: "Projetos",
        value: String(rows.length),
        numbers: [rows.length],
        tier: 1,
        source: "projects",
      });
  }

  if (need.has("sales")) {
    const r = await supabase
      .from("payment_sales")
      .select("amount,status,created_at,gateway")
      .order("created_at", { ascending: false })
      .limit(50);
    const rows = (r.data ?? []) as Array<{ amount: string | number; status: string }>;
    data.sales = rows;
    if (rows.length === 0) missing.push("vendas registradas");
    else {
      const paid = rows.filter((s) => ["paid", "approved", "confirmed"].includes(String(s.status)));
      const total = round2(paid.reduce((s, r2) => s + Number(r2.amount), 0));
      facts.push({
        key: "sales.total",
        label: "Total de vendas confirmadas (últimas 50)",
        value: money(total),
        numbers: [total, paid.length, rows.length],
        tier: 1,
        source: "payment_sales",
      });
    }
  }

  if (need.has("sites")) {
    const r = await supabase.from("published_sites").select("slug,created_at").limit(50);
    const rows = r.data ?? [];
    data.sites = rows;
    if (rows.length === 0) missing.push("sites publicados");
    else
      facts.push({
        key: "sites.count",
        label: "Sites publicados",
        value: String(rows.length),
        numbers: [rows.length],
        tier: 1,
        source: "published_sites",
      });
  }

  return {
    now: now.toISOString(),
    timeZone,
    period,
    facts,
    data,
    missing,
    deterministicAnswer,
    hasAnyData: facts.length > 0,
  };
}
