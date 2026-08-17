/**
 * Orquestração determinística da análise financeira (DATA TRUTH -> BUSINESS LOGIC).
 * A IA só entra depois, e apenas para insights textuais.
 */
import { ingestFinancialDocument, decodeBase64 } from "./financial-ingestion.server";
import {
  normalizeTransactions,
  extractStatementInfo,
  buildFinancialContext,
  type FinancialTransaction,
} from "./financial-brain.server";
import { cleanDesc } from "./finance-parser.server";

export type FinanceUiAnalysis = {
  status: string;
  document_id: string | null;
  period: string;
  period_start: string | null;
  period_end: string | null;
  statement: ReturnType<typeof extractStatementInfo>;
  summary: {
    totalSpent: number;
    totalReceived: number;
    balance: number;
    txCount: number;
    unknownDirection: number;
    internalTransfersIn: number;
    internalTransfersOut: number;
    grossInflow: number;
    grossOutflow: number;
    refunds: number;
    fees: number;
    dailyAvg: number;
    weeklyAvg: number;
    monthlyAvg: number;
  };
  categories: { name: string; value: number; percentage: number }[];
  establishments: { name: string; total: number; count: number; avg: number }[];
  paymentMethods: { name: string; value: number; percentage: number }[];
  timeline: { date: string; amount: number }[];
  maioresCompras: { date: string; establishment: string; value: number; source_page: number | null; source_text: string | null }[];
  gastosRecorrentes: { name: string; value: number; frequency: string }[];
  transactions: FinancialTransaction[];
  reconciliation: { reconciled: boolean; reason: string; difference: number | null };
  anomalies: { type: string; message: string; tx_id?: string }[];
  warnings: string[];
  insights: { positives: string[]; negatives: string[]; suggestions: string[] };
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const brl = (n: number) => `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function merchantKey(desc: string): string {
  const c = cleanDesc(desc).toLowerCase();
  const w = c.split(/[\s/*-]+/).filter((x) => x.length > 2).slice(0, 2).join(" ");
  return (w || c).replace(/\b\w/g, (m) => m.toUpperCase());
}

export async function runFinancialPipeline(input: { base64: string; fileName: string; mimeType?: string; documentId?: string | null }) {
  const bytes = decodeBase64(input.base64);
  const ingestion = await ingestFinancialDocument({ bytes, fileName: input.fileName, mimeType: input.mimeType });
  if (ingestion.status !== "EXTRACTED") {
    return { ingestion, bytes, transactions: [] as FinancialTransaction[], context: null };
  }
  const transactions = normalizeTransactions(ingestion.pages, { documentId: input.documentId ?? null, format: ingestion.format });
  const statement = extractStatementInfo(ingestion.fullText, transactions);
  const context = buildFinancialContext({ statement, transactions, warnings: ingestion.warnings, source_references: [] });
  return { ingestion, bytes, transactions, context };
}

export function buildUiAnalysis(args: {
  documentId: string | null;
  transactions: FinancialTransaction[];
  context: NonNullable<Awaited<ReturnType<typeof runFinancialPipeline>>["context"]>;
  status: string;
}): FinanceUiAnalysis {
  const { transactions: txs, context } = args;
  const m = context.metrics;
  const debits = txs.filter((t) => t.direction === "debit");

  const first = context.statement.period_start;
  const last = context.statement.period_end;
  const spanDays = first && last ? Math.max(1, (Date.parse(last) - Date.parse(first)) / 86400000 + 1) : 1;

  const categories = Object.entries(m.category_totals)
    .map(([name, value]) => ({ name, value: r2(value), percentage: m.total_expenses ? r2((value / m.total_expenses) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);

  const byMerch = new Map<string, { total: number; count: number }>();
  for (const t of debits) {
    const k = merchantKey(t.description);
    const cur = byMerch.get(k) ?? { total: 0, count: 0 };
    cur.total += t.amount; cur.count += 1;
    byMerch.set(k, cur);
  }
  const establishments = [...byMerch.entries()]
    .map(([name, v]) => ({ name, total: r2(v.total), count: v.count, avg: r2(v.total / v.count) }))
    .sort((a, b) => b.total - a.total).slice(0, 8);

  const byMethod = new Map<string, number>();
  for (const t of debits) byMethod.set(t.method, (byMethod.get(t.method) ?? 0) + t.amount);
  const paymentMethods = [...byMethod.entries()]
    .map(([name, value]) => ({ name, value: r2(value), percentage: m.total_expenses ? r2((value / m.total_expenses) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);

  const byDate = new Map<string, number>();
  for (const t of debits) byDate.set(t.date, (byDate.get(t.date) ?? 0) + t.amount);
  const timeline = [...byDate.entries()].map(([date, amount]) => ({ date, amount: r2(amount) })).sort((a, b) => a.date.localeCompare(b.date));

  const maioresCompras = debits
    .map((t) => ({ date: t.date, establishment: t.description, value: r2(t.amount), source_page: t.source_page, source_text: t.source_text }))
    .sort((a, b) => b.value - a.value).slice(0, 10);

  const groups = new Map<string, FinancialTransaction[]>();
  for (const t of debits) groups.set(merchantKey(t.description), [...(groups.get(merchantKey(t.description)) ?? []), t]);
  const gastosRecorrentes: { name: string; value: number; frequency: string }[] = [];
  for (const [name, list] of groups) {
    if (list.length < 2) continue;
    const vals = list.map((t) => t.amount);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    if (vals.some((v) => Math.abs(v - avg) / avg > 0.15)) continue;
    const gaps: number[] = [];
    for (let i = 1; i < list.length; i++) gaps.push((Date.parse(list[i]!.date) - Date.parse(list[i - 1]!.date)) / 86400000);
    const gap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 30;
    gastosRecorrentes.push({ name, value: r2(avg), frequency: gap <= 10 ? "Semanal" : gap <= 45 ? "Mensal" : gap <= 120 ? "Trimestral" : "Esporádico" });
  }
  gastosRecorrentes.sort((a, b) => b.value - a.value);

  const positives: string[] = [];
  const negatives: string[] = [];
  const suggestions: string[] = [];
  if (m.net_result > 0) positives.push(`Resultado positivo de ${brl(m.net_result)} no período.`);
  else if (m.net_result < 0) negatives.push(`Saída líquida de ${brl(Math.abs(m.net_result))} no período.`);
  const top = categories[0];
  if (top) {
    if (top.percentage > 40) negatives.push(`${top.name} concentra ${top.percentage}% das despesas (${brl(top.value)}).`);
    suggestions.push(`Reduzir 15% em ${top.name} liberaria ${brl(r2(top.value * 0.15))} no período.`);
  }
  if (m.unknown_direction_count) negatives.push(`${m.unknown_direction_count} transações sem direção comprovável — marcadas como NEEDS_REVIEW.`);
  for (const a of context.anomalies) negatives.push(a.message);
  if (context.reconciliation.reason === "RECONCILIATION_WARNING") {
    negatives.push(`RECONCILIATION_WARNING: diferença de ${brl(Math.abs(context.reconciliation.difference ?? 0))} entre saldo declarado e calculado.`);
  }
  if (!positives.length) positives.push(`${txs.length} transações extraídas e rastreáveis até o documento.`);
  if (!suggestions.length) suggestions.push("Mantenha o padrão atual e revise as transações sem direção definida.");

  return {
    status: args.status,
    document_id: args.documentId,
    period: first && last ? `${first} a ${last}` : "Período não identificado",
    period_start: first,
    period_end: last,
    statement: context.statement,
    summary: {
      totalSpent: m.total_expenses,
      totalReceived: m.total_income,
      balance: m.net_result,
      txCount: m.transaction_count,
      unknownDirection: m.unknown_direction_count,
      internalTransfersIn: m.transfers_in,
      internalTransfersOut: m.transfers_out,
      grossInflow: m.gross_inflow,
      grossOutflow: m.gross_outflow,
      refunds: m.total_refunds,
      fees: m.total_fees,
      dailyAvg: r2(m.total_expenses / spanDays),
      weeklyAvg: r2((m.total_expenses / spanDays) * 7),
      monthlyAvg: r2((m.total_expenses / spanDays) * 30),
    },
    categories,
    establishments,
    paymentMethods,
    timeline,
    maioresCompras,
    gastosRecorrentes: gastosRecorrentes.slice(0, 9),
    transactions: txs,
    reconciliation: context.reconciliation,
    anomalies: context.anomalies,
    warnings: context.warnings,
    insights: { positives, negatives, suggestions },
  };
}
