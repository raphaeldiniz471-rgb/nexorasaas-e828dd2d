/**
 * NEXORA — FINANCIAL ADAPTIVE INTELLIGENCE LAYER
 *
 * Camada determinística que adapta a apresentação ao documento analisado.
 * Regras absolutas:
 *  - Nomenclatura vem do documento (semanticamente identificada), nunca fixa na UI.
 *  - Nenhuma economia é afirmada sem cálculo determinístico em centavos.
 *  - Despesa essencial nunca vira oportunidade automática de redução.
 *  - Categoria nunca vira merchant. Na dúvida: UNKNOWN / null / "não estimado".
 */

import type { FinancialTransaction } from "./financial-brain.server";
import { detectRecurrence, isValidMerchant, merchantGroupKey, centsToBRL } from "./financial-semantics.server";
import {
  buildTerminologyProfile,
  buildTerminologyProfileFromText,
  type TerminologyPage,
  type TerminologyProfile,
} from "./financial-terminology.server";

/* ------------------------------------------------------------------ *
 * 1. TERMINOLOGIA DO DOCUMENTO
 * ------------------------------------------------------------------ */

export type FinancialDocumentTerminology = {
  incomeLabel: string;
  expenseLabel: string;
  balanceLabel: string;
  transactionLabel: string;
  transferLabel?: string;
  sourceTerms: { income?: string[]; expense?: string[]; balance?: string[] };
};

type TermFamily = { term: string; label: string; re: RegExp };

const INCOME_TERMS: TermFamily[] = [
  { term: "Créditos", label: "Total de Créditos", re: /\bcr[eé]ditos?\b/gi },
  { term: "Entradas", label: "Total de Entradas", re: /\bentradas?\b/gi },
  { term: "Receitas", label: "Receita Total", re: /\breceitas?\b/gi },
  { term: "Depósitos", label: "Total de Depósitos", re: /\bdep[oó]sitos?\b/gi },
  { term: "Recebimentos", label: "Total de Recebimentos", re: /\brecebimentos?\b/gi },
];

const EXPENSE_TERMS: TermFamily[] = [
  { term: "Débitos", label: "Total de Débitos", re: /\bd[eé]bitos?\b/gi },
  { term: "Saídas", label: "Total de Saídas", re: /\bsa[ií]das?\b/gi },
  { term: "Despesas", label: "Despesas Totais", re: /\bdespesas?\b/gi },
  { term: "Pagamentos", label: "Total de Pagamentos", re: /\bpagamentos?\b/gi },
  { term: "Compras", label: "Total de Compras", re: /\bcompras\b/gi },
];

const BALANCE_TERMS: TermFamily[] = [
  { term: "Saldo Disponível", label: "Saldo Disponível", re: /\bsaldo dispon[ií]vel\b/gi },
  { term: "Saldo Final", label: "Saldo Final", re: /\bsaldo final\b/gi },
  { term: "Saldo do Período", label: "Saldo do Período", re: /\bsaldo do per[ií]odo\b/gi },
  { term: "Saldo", label: "Saldo", re: /\bsaldo\b/gi },
];

function countAll(text: string, re: RegExp): number {
  return (text.match(new RegExp(re.source, "gi")) ?? []).length;
}

function pick(text: string, families: TermFamily[]): { label: string; terms: string[] } | null {
  const scored = families
    .map((f) => ({ f, n: countAll(text, f.re) }))
    .filter((s) => s.n > 0)
    .sort((a, b) => b.n - a.n);
  if (!scored.length) return null;
  return { label: scored[0]!.f.label, terms: scored.map((s) => s.f.term) };
}

/**
 * Identifica semanticamente como o documento denomina seus fluxos.
 * Sem evidência textual -> rótulos neutros (nunca "Total de Gastos" fixo).
 */
export function detectTerminology(documentText: string, pages?: TerminologyPage[]): FinancialDocumentTerminology {
  const profile = pages?.length
    ? buildTerminologyProfile(pages)
    : buildTerminologyProfileFromText(documentText ?? "");
  return terminologyFromProfile(profile);
}

/** Projeção legacy do Adaptive Terminology Model (apenas rótulos). */
export function terminologyFromProfile(profile: TerminologyProfile): FinancialDocumentTerminology {
  return {
    incomeLabel: profile.income.label,
    expenseLabel: profile.expense.label,
    balanceLabel: profile.balance.label,
    transactionLabel: profile.transaction.term,
    transferLabel: profile.transfer.adaptive ? profile.transfer.term : undefined,
    sourceTerms: {
      income: profile.income.source_terms,
      expense: profile.expense.source_terms,
      balance: profile.balance.source_terms,
    },
  };
}

/* ------------------------------------------------------------------ *
 * 2. ESSENCIALIDADE / CONTROLABILIDADE
 * ------------------------------------------------------------------ */

export type ExpenseType = "ESSENTIAL" | "DISCRETIONARY" | "CONTRACTUAL" | "VARIABLE" | "TRANSFER" | "UNKNOWN";

const ESSENTIAL_RE =
  /(aluguel|condom[ií]nio|[aá]gua|saneamento|energia|luz el[eé]trica|el[eé]trica|g[aá]s|supermercado|mercado|hortifruti|imposto|iptu|ipva|inss|tarifa banc[aá]ria|plano de sa[uú]de|farm[aá]cia|escola|mensalidade escolar|transporte p[uú]blico|combust[ií]vel)/i;

const CONTRACTUAL_RE =
  /(financiamento|parcelamento|parcela|empr[eé]stimo|consignado|cons[oó]rcio|seguro|contrato|presta[cç][aã]o|aluguel|plano de sa[uú]de|internet|telefone|celular|provedor)/i;

const DISCRETIONARY_RE =
  /(streaming|netflix|spotify|disney|hbo|max\b|prime video|deezer|globoplay|paramount|assinatura|subscription|delivery|ifood|rappi|restaurante|fast food|lanche|bar\b|cafeteria|caf[eé]|cinema|lazer|viagem|hotel|jogos?|game|roupas?|vestu[aá]rio|shopping|loja|store|cosm[eé]tico|perfum|academia|studio fit|barbearia|sal[aã]o|pet shop|presente)/i;

/** Classificação semântica conservadora — sem evidência textual retorna UNKNOWN. */
export function classifyExpenseType(tx: Pick<FinancialTransaction, "description" | "category" | "flow_type" | "merchant">): ExpenseType {
  if (tx.flow_type === "INTERNAL_TRANSFER") return "TRANSFER";
  const hay = `${tx.description ?? ""} ${tx.category ?? ""}`;
  if (!hay.trim()) return "UNKNOWN";
  if (DISCRETIONARY_RE.test(hay) && !ESSENTIAL_RE.test(hay)) return "DISCRETIONARY";
  if (ESSENTIAL_RE.test(hay)) return CONTRACTUAL_RE.test(hay) && /aluguel|financiamento|parcel|empr[eé]stimo|seguro|plano de sa[uú]de/i.test(hay) ? "CONTRACTUAL" : "ESSENTIAL";
  if (CONTRACTUAL_RE.test(hay)) return "CONTRACTUAL";
  if (tx.flow_type === "FEE") return "ESSENTIAL";
  return "UNKNOWN";
}

/** 0..1 — quanto o usuário consegue realmente controlar essa despesa. */
export function controllabilityScore(type: ExpenseType): number {
  switch (type) {
    case "DISCRETIONARY": return 1;
    case "VARIABLE": return 0.6;
    case "UNKNOWN": return 0.3;
    case "CONTRACTUAL": return 0.15;
    case "ESSENTIAL": return 0.1;
    case "TRANSFER": return 0;
  }
}

export type Actionability = "HIGH" | "MEDIUM" | "LOW";

export function actionabilityScore(args: {
  type: ExpenseType;
  recurring: boolean;
  occurrences: number;
  amountCents: number;
  totalExpensesCents: number;
}): { score: number; level: Actionability } {
  const discretionary = args.type === "DISCRETIONARY" ? 1 : args.type === "VARIABLE" ? 0.5 : 0;
  const control = controllabilityScore(args.type);
  const recurrence = args.recurring ? 1 : Math.min(1, args.occurrences / 5);
  const impact = args.totalExpensesCents > 0 ? Math.min(1, args.amountCents / (args.totalExpensesCents * 0.2)) : 0;
  const score = Math.round((discretionary * 0.35 + control * 0.25 + recurrence * 0.2 + impact * 0.2) * 100);
  const level: Actionability = score >= 65 ? "HIGH" : score >= 40 ? "MEDIUM" : "LOW";
  return { score, level };
}

/* ------------------------------------------------------------------ *
 * 3. RECORRÊNCIA ACIONÁVEL
 * ------------------------------------------------------------------ */

export type ActionableRecurring = {
  name: string;
  value: number;
  frequency: string;
  occurrences: number;
  level: string;
  expense_type: ExpenseType;
  actionability: Actionability;
  actionability_score: number;
};

/** Recorrência confirmada + controlável. Essenciais/contratuais ficam de fora da vitrine. */
export function detectActionableRecurring(txs: FinancialTransaction[], totalExpensesCents: number): ActionableRecurring[] {
  const confirmed = detectRecurrence(txs).filter((r) => r.level === "RECURRENCE_CONFIRMED");
  const byKey = new Map<string, FinancialTransaction[]>();
  for (const t of txs) {
    if (!t.merchant) continue;
    const k = merchantGroupKey(t.merchant);
    byKey.set(k, [...(byKey.get(k) ?? []), t]);
  }
  const out: ActionableRecurring[] = [];
  for (const r of confirmed) {
    const list = byKey.get(merchantGroupKey(r.name)) ?? [];
    const sample = list[0];
    const type = sample
      ? classifyExpenseType(sample)
      : classifyExpenseType({ description: r.name, category: "", flow_type: "EXPENSE", merchant: r.name });
    if (type === "ESSENTIAL" || type === "CONTRACTUAL" || type === "TRANSFER") continue;
    const a = actionabilityScore({
      type,
      recurring: true,
      occurrences: r.occurrences,
      amountCents: Math.round(r.value * 100) * r.occurrences,
      totalExpensesCents,
    });
    if (a.level === "LOW") continue;
    out.push({
      name: r.name,
      value: r.value,
      frequency: r.frequency,
      occurrences: r.occurrences,
      level: r.level,
      expense_type: type,
      actionability: a.level,
      actionability_score: a.score,
    });
  }
  return out.sort((a, b) => b.actionability_score - a.actionability_score || b.value - a.value);
}

/* ------------------------------------------------------------------ *
 * 4. OPORTUNIDADES DE ECONOMIA
 * ------------------------------------------------------------------ */

export type SavingOpportunity = {
  category: string;
  merchants: string[];
  transactions: number;
  total_cents: number;
  total: number;
  potential: "alto" | "moderado" | "baixo";
  calculated_saving_cents: number | null;
  saving_label: string;
  recommendation: string;
  confidence: number;
};

const SUBSCRIPTION_RE = /(streaming|netflix|spotify|disney|hbo|max\b|prime video|deezer|globoplay|paramount|assinatura|subscription)/i;

/** Categorias essenciais nunca viram oportunidade de corte. */
export const ESSENTIAL_CATEGORY_RE = /(moradia|utilidades|[aá]gua|energia|aluguel|imposto|sa[uú]de|supermercado|mercado|educa[cç][aã]o)/i;

/** Oportunidades nascem apenas de despesas discricionárias com evidência real. */
export function detectOpportunities(txs: FinancialTransaction[], totalExpensesCents: number): SavingOpportunity[] {
  const debits = txs.filter((t) => t.direction === "debit" && t.flow_type !== "INTERNAL_TRANSFER");
  const groups = new Map<string, { cents: number; count: number; merchants: Set<string>; subs: Set<string> }>();

  for (const t of debits) {
    if (classifyExpenseType(t) !== "DISCRETIONARY") continue;
    const cat = t.category || "Outros";
    // Nunca tratar categoria essencial como oportunidade, mesmo que a transação pareça opcional.
    if (ESSENTIAL_CATEGORY_RE.test(cat)) continue;

    const g = groups.get(cat) ?? { cents: 0, count: 0, merchants: new Set<string>(), subs: new Set<string>() };
    g.cents += t.amount_cents;
    g.count += 1;
    if (t.merchant && isValidMerchant(t.merchant)) {
      g.merchants.add(t.merchant);
      if (SUBSCRIPTION_RE.test(`${t.description} ${t.category}`)) g.subs.add(merchantGroupKey(t.merchant));
    }
    groups.set(cat, g);
  }

  const out: SavingOpportunity[] = [];
  for (const [category, g] of groups) {
    const share = totalExpensesCents > 0 ? g.cents / totalExpensesCents : 0;
    const multipleSubs = g.subs.size >= 2;
    const potential: SavingOpportunity["potential"] =
      multipleSubs || (share >= 0.15 && g.count >= 4) ? "alto" : share >= 0.05 || g.count >= 3 ? "moderado" : "baixo";
    if (potential === "baixo" && g.count < 2) continue;

    // Economia só é afirmada quando existe cálculo determinístico:
    // assinaturas duplicadas -> soma das assinaturas excedentes (mantendo a mais barata).
    let saving: number | null = null;
    if (multipleSubs) {
      const subTotals = new Map<string, number>();
      for (const t of debits) {
        if (!t.merchant || !SUBSCRIPTION_RE.test(`${t.description} ${t.category}`)) continue;
        const k = merchantGroupKey(t.merchant);
        if (!g.subs.has(k)) continue;
        subTotals.set(k, (subTotals.get(k) ?? 0) + t.amount_cents);
      }
      const values = [...subTotals.values()].sort((a, b) => a - b);
      if (values.length >= 2) saving = values.slice(1).reduce((s, v) => s + v, 0);
    }

    const recommendation = multipleSubs
      ? `Você possui ${g.subs.size} assinaturas recorrentes em ${category}. Avaliar quais realmente estão sendo utilizadas pode representar uma oportunidade de economia.`
      : `${category}: ${g.count} transações somando ${centsToBRL(g.cents)}. Avaliar a frequência desses gastos opcionais.`;

    out.push({
      category,
      merchants: [...g.merchants],
      transactions: g.count,
      total_cents: g.cents,
      total: Math.round(g.cents) / 100,
      potential,
      calculated_saving_cents: saving,
      saving_label: saving === null ? "Potencial de economia: não estimado" : `Potencial calculado: ${centsToBRL(saving)}`,
      recommendation,
      confidence: multipleSubs ? 0.9 : g.count >= 3 ? 0.7 : 0.5,
    });
  }
  return out.sort((a, b) => b.total_cents - a.total_cents);
}

/* ------------------------------------------------------------------ *
 * 5. GRÁFICO DE DISTRIBUIÇÃO (determinístico)
 * ------------------------------------------------------------------ */

export type ChartSlice = {
  name: string;
  value: number;
  value_cents: number;
  percentage: number;
  transactions: number;
  merchants: string[];
  grouped: boolean;
};

/**
 * Distribuição proporcional dos gastos reais.
 * Agrupamento em "Outros" é determinístico: fatias < 3% além das 6 maiores.
 */
export function buildDistributionChart(txs: FinancialTransaction[], opts?: { maxSlices?: number; minShare?: number }): ChartSlice[] {
  const maxSlices = opts?.maxSlices ?? 6;
  const minShare = opts?.minShare ?? 3;
  const debits = txs.filter((t) => t.direction === "debit" && t.flow_type !== "INTERNAL_TRANSFER");
  const total = debits.reduce((s, t) => s + t.amount_cents, 0);
  if (!total) return [];

  const map = new Map<string, { cents: number; count: number; merchants: Set<string> }>();
  for (const t of debits) {
    const key = t.category || "Outros";
    const g = map.get(key) ?? { cents: 0, count: 0, merchants: new Set<string>() };
    g.cents += t.amount_cents;
    g.count += 1;
    if (t.merchant && isValidMerchant(t.merchant)) g.merchants.add(t.merchant);
    map.set(key, g);
  }

  const all = [...map.entries()]
    .map(([name, g]) => ({ name, cents: g.cents, count: g.count, merchants: [...g.merchants] }))
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));

  const main: typeof all = [];
  const rest: typeof all = [];
  for (const c of all) {
    const share = (c.cents / total) * 100;
    if (main.length < maxSlices && (share >= minShare || main.length === 0)) main.push(c);
    else rest.push(c);
  }

  const slices: ChartSlice[] = main.map((c) => ({
    name: c.name,
    value: Math.round(c.cents) / 100,
    value_cents: c.cents,
    percentage: Math.round((c.cents / total) * 1000) / 10,
    transactions: c.count,
    merchants: c.merchants.slice(0, 4),
    grouped: false,
  }));

  if (rest.length) {
    const cents = rest.reduce((s, c) => s + c.cents, 0);
    slices.push({
      name: "Outros",
      value: Math.round(cents) / 100,
      value_cents: cents,
      percentage: Math.round((cents / total) * 1000) / 10,
      transactions: rest.reduce((s, c) => s + c.count, 0),
      merchants: [],
      grouped: true,
    });
  }
  return slices;
}

/* ------------------------------------------------------------------ *
 * 6. PERFIL SEMÂNTICO DO DOCUMENTO
 * ------------------------------------------------------------------ */

export type DocumentSemanticProfile = {
  document_type: string;
  institution: string | null;
  period_start: string | null;
  period_end: string | null;
  terminology: FinancialDocumentTerminology;
  columns: string[];
  flow_types: string[];
  categories: string[];
  merchants: string[];
  expense_type_totals: Record<ExpenseType, number>;
  has_opening_balance: boolean;
  has_closing_balance: boolean;
  transaction_count: number;
};

export function buildDocumentProfile(args: {
  documentText: string;
  pages?: TerminologyPage[];
  statement: { institution: string | null; period_start: string | null; period_end: string | null; opening_balance: number | null; closing_balance: number | null };
  transactions: FinancialTransaction[];
}): DocumentSemanticProfile {
  const text = args.documentText ?? "";
  const terminology = detectTerminology(text, args.pages);
  const columns = ["Data", "Descrição", "Valor", "Tipo", "Forma de pagamento", "Saldo"].filter((c) =>
    new RegExp(c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(text),
  );
  const totals: Record<ExpenseType, number> = { ESSENTIAL: 0, DISCRETIONARY: 0, CONTRACTUAL: 0, VARIABLE: 0, TRANSFER: 0, UNKNOWN: 0 };
  for (const t of args.transactions) {
    if (t.direction !== "debit") continue;
    totals[classifyExpenseType(t)] += t.amount_cents;
  }

  // "Cartão de crédito" pode aparecer apenas como forma de pagamento num extrato:
  // extrato tem prioridade sobre fatura quando ambos os termos existem.
  const documentType = /extrato/i.test(text)
    ? "EXTRATO_BANCARIO"
    : /fatura|limite dispon[ií]vel|vencimento da fatura/i.test(text)
      ? "FATURA_CARTAO"
      : "DOCUMENTO_FINANCEIRO";


  return {
    document_type: documentType,
    institution: args.statement.institution,
    period_start: args.statement.period_start,
    period_end: args.statement.period_end,
    terminology,
    columns,
    flow_types: [...new Set(args.transactions.map((t) => t.flow_type))],
    categories: [...new Set(args.transactions.filter((t) => t.direction === "debit").map((t) => t.category))],
    merchants: [...new Set(args.transactions.map((t) => t.merchant).filter((m): m is string => !!m && isValidMerchant(m)))],
    expense_type_totals: totals,
    has_opening_balance: args.statement.opening_balance !== null,
    has_closing_balance: args.statement.closing_balance !== null,
    transaction_count: args.transactions.length,
  };
}

/* ------------------------------------------------------------------ *
 * 7. INSIGHT ENGINE 2.0
 * ------------------------------------------------------------------ */

export type AdaptiveInsight = {
  type: string;
  priority: "high" | "medium" | "low";
  evidence: string;
  actionability: Actionability;
  category: string | null;
  merchant: string | null;
  base_amount_cents?: number;
  calculated_saving_cents?: number | null;
  confidence: number;
  recommendation: string;
};

/** Só gera insight quando existe ação plausível apoiada em evidência. */
export function buildAdaptiveInsights(args: {
  opportunities: SavingOpportunity[];
  actionableRecurring: ActionableRecurring[];
  totalExpensesCents: number;
}): AdaptiveInsight[] {
  const out: AdaptiveInsight[] = [];
  for (const o of args.opportunities) {
    if (o.confidence < 0.5) continue;
    out.push({
      type: o.calculated_saving_cents !== null ? "SUBSCRIPTION_OVERLAP" : "DISCRETIONARY_SPENDING",
      priority: o.potential === "alto" ? "high" : o.potential === "moderado" ? "medium" : "low",
      evidence: `${o.transactions} transações em ${o.category} somando ${centsToBRL(o.total_cents)}${o.merchants.length ? ` (${o.merchants.slice(0, 3).join(", ")})` : ""}.`,
      actionability: o.potential === "alto" ? "HIGH" : o.potential === "moderado" ? "MEDIUM" : "LOW",
      category: o.category,
      merchant: o.merchants[0] ?? null,
      base_amount_cents: o.total_cents,
      calculated_saving_cents: o.calculated_saving_cents,
      confidence: o.confidence,
      recommendation: o.recommendation,
    });
  }
  for (const r of args.actionableRecurring.slice(0, 3)) {
    out.push({
      type: "ACTIONABLE_RECURRING_EXPENSE",
      priority: r.actionability === "HIGH" ? "high" : "medium",
      evidence: `${r.name}: ${r.occurrences} cobranças ${r.frequency.toLowerCase()} de ${centsToBRL(Math.round(r.value * 100))}.`,
      actionability: r.actionability,
      category: null,
      merchant: r.name,
      base_amount_cents: Math.round(r.value * 100),
      calculated_saving_cents: null,
      confidence: 0.8,
      recommendation: `Revisar a assinatura/serviço recorrente ${r.name} — cobrança ${r.frequency.toLowerCase()} controlável.`,
    });
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

/** Confidence gate: recomendação forte só acima de 0.65. */
export function isStrongInsight(i: AdaptiveInsight): boolean {
  return i.confidence >= 0.65 && i.actionability !== "LOW";
}
