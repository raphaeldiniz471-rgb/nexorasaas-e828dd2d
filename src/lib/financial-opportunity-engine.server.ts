/**
 * NEXORA — UNIFIED OPPORTUNITY / INSIGHT ENGINE
 *
 * Fonte de verdade única para "Oportunidades de economia" e "Insights & Sugestões".
 *
 * Invariantes:
 *  - Nenhuma recomendação nasce do total bruto de uma categoria; sempre das transações classificadas.
 *  - Categoria mista (ESSENTIAL + DISCRETIONARY) nunca recebe percentual arbitrário.
 *  - Economia só existe com regra determinística (rule_id) e provenance verificável.
 *  - Sem regra determinística -> "Potencial de economia: não estimado".
 *  - ESSENTIAL / CONTRACTUAL / TRANSFER nunca viram oportunidade automática de corte.
 */

import type { FinancialTransaction } from "./financial-brain.server";
import { centsToBRL, isValidMerchant, merchantGroupKey } from "./financial-semantics.server";
import {
  classifyExpenseType,
  actionabilityScore,
  ESSENTIAL_CATEGORY_RE,
  type ExpenseType,
  type Actionability,
} from "./financial-adaptive.server";

/* ------------------------------------------------------------------ *
 * Linguagem
 * ------------------------------------------------------------------ */

export function pluralTransactions(n: number): string {
  return n === 1 ? "1 transação" : `${n} transações`;
}

export function pluralCharges(n: number): string {
  return n === 1 ? "1 cobrança" : `${n} cobranças`;
}

/* ------------------------------------------------------------------ *
 * Modelo
 * ------------------------------------------------------------------ */

export type SavingRuleId = "DUPLICATE_SUBSCRIPTIONS" | "NONE";

export type OpportunityRecord = {
  category: string;
  merchants: string[];
  transactions: number;
  total_cents: number;
  total: number;
  potential: "alto" | "moderado" | "baixo";
  classification: ExpenseType;
  mixed_category: boolean;
  category_total_cents: number;
  base_amount_cents: number;
  source_transaction_ids: string[];
  rule_id: SavingRuleId;
  percentage: number | null;
  calculated_saving_cents: number | null;
  calculation_method: string;
  source_provenance: { transaction_id: string; date: string; amount_cents: number; description: string }[];
  confidence: number;
  actionability: Actionability;
  saving_label: string;
  reason: string;
  recommendation: string;
};

const SUBSCRIPTION_RE = /(streaming|netflix|spotify|disney|hbo|max\b|prime video|deezer|globoplay|paramount|assinatura|subscription)/i;

const NOT_ESTIMATED = "Potencial de economia: não estimado";

/* ------------------------------------------------------------------ *
 * Engine
 * ------------------------------------------------------------------ */

export function buildOpportunityModel(
  txs: FinancialTransaction[],
  totalExpensesCents: number,
): OpportunityRecord[] {
  const debits = txs.filter((t) => t.direction === "debit" && t.flow_type !== "INTERNAL_TRANSFER");

  // Total bruto por categoria — usado apenas para detectar categoria mista, nunca como base de corte.
  const categoryTotals = new Map<string, number>();
  const categoryTypes = new Map<string, Set<ExpenseType>>();
  for (const t of debits) {
    const cat = t.category || "Outros";
    categoryTotals.set(cat, (categoryTotals.get(cat) ?? 0) + t.amount_cents);
    const set = categoryTypes.get(cat) ?? new Set<ExpenseType>();
    set.add(classifyExpenseType(t));
    categoryTypes.set(cat, set);
  }

  type Group = {
    cents: number;
    items: FinancialTransaction[];
    merchants: Set<string>;
    subs: Set<string>;
  };
  const groups = new Map<string, Group>();

  for (const t of debits) {
    if (classifyExpenseType(t) !== "DISCRETIONARY") continue;
    const cat = t.category || "Outros";
    if (ESSENTIAL_CATEGORY_RE.test(cat)) continue;
    const g = groups.get(cat) ?? { cents: 0, items: [], merchants: new Set<string>(), subs: new Set<string>() };
    g.cents += t.amount_cents;
    g.items.push(t);
    if (t.merchant && isValidMerchant(t.merchant)) {
      g.merchants.add(t.merchant);
      if (SUBSCRIPTION_RE.test(`${t.description} ${t.category}`)) g.subs.add(merchantGroupKey(t.merchant));
    }
    groups.set(cat, g);
  }

  const out: OpportunityRecord[] = [];

  for (const [category, g] of groups) {
    const share = totalExpensesCents > 0 ? g.cents / totalExpensesCents : 0;
    const multipleSubs = g.subs.size >= 2;
    const count = g.items.length;
    const potential: OpportunityRecord["potential"] =
      multipleSubs || (share >= 0.15 && count >= 4) ? "alto" : share >= 0.05 || count >= 3 ? "moderado" : "baixo";
    if (potential === "baixo" && count < 2) continue;

    const categoryTotal = categoryTotals.get(category) ?? g.cents;
    const mixed = (categoryTypes.get(category)?.size ?? 1) > 1 || categoryTotal !== g.cents;

    // Economia determinística: assinaturas duplicadas -> mantém a mais barata, economiza as excedentes.
    let savingCents: number | null = null;
    let ruleId: SavingRuleId = "NONE";
    let percentage: number | null = null;
    let method = "Sem regra determinística aplicável — nenhuma economia foi estimada.";
    let savingIds: string[] = [];

    if (multipleSubs) {
      const subTotals = new Map<string, { cents: number; ids: string[] }>();
      for (const t of g.items) {
        if (!t.merchant || !SUBSCRIPTION_RE.test(`${t.description} ${t.category}`)) continue;
        const k = merchantGroupKey(t.merchant);
        const cur = subTotals.get(k) ?? { cents: 0, ids: [] };
        cur.cents += t.amount_cents;
        cur.ids.push(t.id);
        subTotals.set(k, cur);
      }
      const values = [...subTotals.values()].sort((a, b) => a.cents - b.cents);
      if (values.length >= 2) {
        const excess = values.slice(1);
        savingCents = excess.reduce((s, v) => s + v.cents, 0);
        savingIds = excess.flatMap((v) => v.ids);
        ruleId = "DUPLICATE_SUBSCRIPTIONS";
        method = `Soma das ${values.length - 1} assinaturas excedentes (mantida a de menor valor) dentro de ${category}.`;
      }
    }

    const baseIds = savingIds.length ? savingIds : g.items.map((t) => t.id);
    const baseCents = savingIds.length
      ? g.items.filter((t) => savingIds.includes(t.id)).reduce((s, t) => s + t.amount_cents, 0)
      : g.cents;

    const a = actionabilityScore({
      type: "DISCRETIONARY",
      recurring: multipleSubs,
      occurrences: count,
      amountCents: g.cents,
      totalExpensesCents,
    });

    const reason = savingCents !== null
      ? method
      : mixed
        ? `${category} reúne gastos de naturezas diferentes; apenas a parte discricionária (${centsToBRL(g.cents)}) foi avaliada e não há regra determinística para estimar economia.`
        : "Não há regra determinística que justifique uma porcentagem de corte para esses gastos.";

    const recommendation = savingCents !== null
      ? `${category}: ${g.subs.size} assinaturas recorrentes identificadas. Manter apenas a essencial libera ${centsToBRL(savingCents)} no período.`
      : `${category}: ${pluralTransactions(count)}, totalizando ${centsToBRL(g.cents)}. Avalie a frequência ${count === 1 ? "desse gasto opcional" : "desses gastos opcionais"}.`;

    out.push({
      category,
      merchants: [...g.merchants],
      transactions: count,
      total_cents: g.cents,
      total: Math.round(g.cents) / 100,
      potential,
      classification: "DISCRETIONARY",
      mixed_category: mixed,
      category_total_cents: categoryTotal,
      base_amount_cents: baseCents,
      source_transaction_ids: baseIds,
      rule_id: ruleId,
      percentage,
      calculated_saving_cents: savingCents,
      calculation_method: method,
      source_provenance: g.items.map((t) => ({
        transaction_id: t.id,
        date: t.date,
        amount_cents: t.amount_cents,
        description: t.description,
      })),
      confidence: multipleSubs ? 0.9 : count >= 3 ? 0.7 : 0.5,
      actionability: a.level,
      saving_label: savingCents === null ? NOT_ESTIMATED : `Potencial calculado: ${centsToBRL(savingCents)}`,
      reason,
      recommendation,
    });
  }

  return out
    .filter((o) => validateOpportunity(o, txs).valid)
    .sort((a, b) => b.total_cents - a.total_cents);
}

/* ------------------------------------------------------------------ *
 * Insight Validator
 * ------------------------------------------------------------------ */

export type OpportunityIssue = { code: string; message: string };

export function validateOpportunity(
  o: OpportunityRecord,
  txs: FinancialTransaction[],
): { valid: boolean; issues: OpportunityIssue[] } {
  const issues: OpportunityIssue[] = [];
  const byId = new Map(txs.map((t) => [t.id, t]));

  if (!o.source_transaction_ids.length) issues.push({ code: "NO_PROVENANCE", message: `${o.category} sem source_transaction_ids.` });

  for (const id of o.source_transaction_ids) {
    const tx = byId.get(id);
    if (!tx) {
      issues.push({ code: "UNVERIFIED_TRANSACTION", message: `Transação inexistente: ${id}` });
      continue;
    }
    if (tx.flow_type === "INTERNAL_TRANSFER") issues.push({ code: "TRANSFER_AS_OPPORTUNITY", message: `Transferência interna em oportunidade: ${id}` });
    const type = classifyExpenseType(tx);
    if (type !== "DISCRETIONARY") issues.push({ code: "NON_DISCRETIONARY_IN_OPPORTUNITY", message: `Transação ${type} em oportunidade: ${id}` });
  }

  if (ESSENTIAL_CATEGORY_RE.test(o.category))
    issues.push({ code: "ESSENTIAL_AS_OPPORTUNITY", message: `Categoria essencial: ${o.category}` });

  const sum = o.source_transaction_ids.reduce((s, id) => s + (byId.get(id)?.amount_cents ?? 0), 0);
  if (sum !== o.base_amount_cents)
    issues.push({ code: "BASE_AMOUNT_MISMATCH", message: `base_amount ${o.base_amount_cents} ≠ soma ${sum}` });

  if (o.calculated_saving_cents !== null) {
    if (o.rule_id === "NONE") issues.push({ code: "SAVING_WITHOUT_RULE", message: `${o.category}: economia sem rule_id.` });
    if (!Number.isInteger(o.calculated_saving_cents)) issues.push({ code: "SAVING_NOT_CENTS", message: `${o.category}: economia não arredondada em centavos.` });
    if (o.calculated_saving_cents > o.base_amount_cents)
      issues.push({ code: "SAVING_EXCEEDS_BASE", message: `${o.category}: economia maior que a base.` });
    if (o.percentage !== null && Math.round((o.base_amount_cents * o.percentage) / 100) !== o.calculated_saving_cents)
      issues.push({ code: "SAVING_MATH_MISMATCH", message: `${o.category}: cálculo percentual inconsistente.` });
  } else if (o.saving_label !== NOT_ESTIMATED) {
    issues.push({ code: "MISSING_NOT_ESTIMATED_LABEL", message: `${o.category}: rótulo de economia inválido.` });
  }

  if (o.mixed_category && o.percentage !== null)
    issues.push({ code: "PERCENT_ON_MIXED_CATEGORY", message: `${o.category}: percentual sobre categoria mista.` });

  return { valid: issues.length === 0, issues };
}

/* ------------------------------------------------------------------ *
 * Insights derivados (mesma fonte de verdade)
 * ------------------------------------------------------------------ */

export type UnifiedInsight = {
  type: string;
  priority: "high" | "medium" | "low";
  category: string | null;
  merchant: string | null;
  evidence: string;
  recommendation: string;
  saving_label: string;
  base_amount_cents: number;
  calculated_saving_cents: number | null;
  rule_id: SavingRuleId;
  source_transaction_ids: string[];
  actionability: Actionability;
  confidence: number;
};

export function buildUnifiedInsights(opportunities: OpportunityRecord[]): UnifiedInsight[] {
  return opportunities.map((o) => ({
    type: o.rule_id === "DUPLICATE_SUBSCRIPTIONS" ? "SUBSCRIPTION_OVERLAP" : "DISCRETIONARY_SPENDING",
    priority: o.potential === "alto" ? "high" : o.potential === "moderado" ? "medium" : "low",
    category: o.category,
    merchant: o.merchants[0] ?? null,
    evidence: `${o.category}: ${pluralTransactions(o.transactions)}, totalizando ${centsToBRL(o.total_cents)}${o.merchants.length ? ` (${o.merchants.slice(0, 3).join(", ")})` : ""}.`,
    recommendation: o.recommendation,
    saving_label: o.saving_label,
    base_amount_cents: o.base_amount_cents,
    calculated_saving_cents: o.calculated_saving_cents,
    rule_id: o.rule_id,
    source_transaction_ids: o.source_transaction_ids,
    actionability: o.actionability,
    confidence: o.confidence,
  }));
}

/** Texto final para "Insights & Sugestões" — sempre com o rótulo de economia. */
export function renderUnifiedSuggestion(i: UnifiedInsight): string {
  return `${i.recommendation} ${i.saving_label}.`;
}
