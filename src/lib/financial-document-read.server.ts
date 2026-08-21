/**
 * NEXORA — DOCUMENT-SOVEREIGN FINANCIAL READ
 *
 * CONTRATO:
 *   "THE DOCUMENT DEFINES THE LANGUAGE.
 *    THE SEMANTIC ENGINE DEFINES THE MEANING.
 *    THE FINANCIAL RULE ENGINE DEFINES THE VALID ACTIONS.
 *    THE PRESENTATION LAYER ONLY PRESENTS VERIFIED RESULTS."
 *
 * Duas responsabilidades, ambas de apresentação/relato — nunca de cálculo:
 *  1. LITERAL TERMINOLOGY: se o documento diz "Salário", "Gastos", "Quanto sobrou",
 *     a interface usa exatamente esses termos (nunca "Receita Total"/"Saldo Final").
 *  2. DOCUMENT_COMPLETE_READ: relatório explícito de leitura ponta a ponta.
 */

import type { TerminologyPage, TerminologyProfile, TerminologyTerm } from "./financial-terminology.server";
import type { FinancialTransaction } from "./financial-brain.server";
import type { OpportunityRecord } from "./financial-opportunity-engine.server";
import { centsToBRL } from "./financial-semantics.server";
import { classifyExpenseType } from "./financial-adaptive.server";
import { normValue } from "./finance-parser.server";

/* ------------------------------------------------------------------ *
 * 1. Terminologia literal do documento
 * ------------------------------------------------------------------ */

export type LiteralTerm = {
  literal: string;
  source_text: string;
  source_page: number;
  occurrences: number;
  value_cents: number | null;
};

export type LiteralTerminology = {
  income: LiteralTerm | null;
  expense: LiteralTerm | null;
  balance: LiteralTerm | null;
};

const INCOME_WORDS = /(sal[aá]rio|receita|entrada|cr[eé]dito|provento|recebimento|renda|ganho|dep[oó]sito|faturamento)/i;
const EXPENSE_WORDS = /(gasto|despesa|sa[ií]da|d[eé]bito|pagamento|custo|desembolso)/i;
const BALANCE_WORDS = /(sobrou|sobra|saldo|restante|resultado|l[ií]quido|diferen[cç]a)/i;
const DATE_PREFIX = /^\s*\d{1,2}[/.\-]\d{1,2}(?:[/.\-]\d{2,4})?\b/;
const EXPLICIT_TOTALIZER = /\b(total|totais|subtotal|resumo|totalizador)\b/i;
const BALANCE_TOTALIZER = /^(quanto sobrou|saldo(?: inicial| final| atual| disponível| em conta)?|resultado(?: líquido)?|líquido|restante)$/i;
const FLOW_TOTALIZER = /^(salário|receitas?|entradas?|créditos?|proventos?|recebimentos?|renda|ganhos?|depósitos?|faturamento|gastos?|despesas?|saídas?|débitos?|custos?|desembolsos?)$/i;

/** Linha de rótulo + valor: "Salário: R$ 8.500,00" / "Quanto sobrou  R$ 3.270,00". */
const LABELED_VALUE = /^\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9\s/().-]{2,44}?)\s*[:\-–]?\s*((?:R\$\s*)?-?\(?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})\)?\s*[DC]?)\s*.*?$/i;

function titleize(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/**
 * Extrai os rótulos LITERAIS de totalização usados pelo próprio documento.
 * Só considera linhas "rótulo + valor" — nunca inventa nomes.
 */
export function detectLiteralTerminology(pages: TerminologyPage[]): LiteralTerminology {
  const found: Record<"income" | "expense" | "balance", Map<string, LiteralTerm>> = {
    income: new Map(),
    expense: new Map(),
    balance: new Map(),
  };

  for (const page of pages ?? []) {
    for (const raw of (page?.text ?? "").split(/\r?\n/)) {
      const m = raw.match(LABELED_VALUE);
      if (!m) continue;
      const label = titleize(m[1]!);
      const value = normValue(m[2]!);
      if (!label || label.length < 3) continue;
      // Só totalizadores explícitos podem substituir os valores reconciliados.
      // Termos como "Pagamento boleto 120,00" são transações, não resumos.
      if (DATE_PREFIX.test(raw)) continue;
      const hasSeparator = /^\s*[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9\s/().-]{2,44}?\s*[:–]\s*/.test(raw);
      // O rótulo exatamente igual a um termo de fluxo ("Gastos 740,00") já é
      // um totalizador do documento: exigir ":" ou "R$" descartava resumos reais.
      const trustedTotalizer = EXPLICIT_TOTALIZER.test(label)
        || BALANCE_TOTALIZER.test(label)
        || FLOW_TOTALIZER.test(label)
        || (FLOW_TOTALIZER.test(label) && (hasSeparator || /R\$/.test(raw)));
      if (!trustedTotalizer) continue;

      let type: "income" | "expense" | "balance" | null = null;
      if (BALANCE_WORDS.test(label)) type = "balance";
      else if (EXPENSE_WORDS.test(label)) type = "expense";
      else if (INCOME_WORDS.test(label)) type = "income";
      if (!type) continue;

      const bucket = found[type];
      const cur = bucket.get(label.toLowerCase());
      if (cur) cur.occurrences += 1;
      else
        bucket.set(label.toLowerCase(), {
          literal: label,
          source_text: raw.trim().slice(0, 200),
          source_page: page.pageNumber,
          occurrences: 1,
          value_cents: value === null ? null : type === "balance" ? Math.round(value * 100) : Math.abs(Math.round(value * 100)),
        });
    }
  }

  const pick = (m: Map<string, LiteralTerm>): LiteralTerm | null =>
    [...m.values()].sort((a, b) => b.occurrences - a.occurrences)[0] ?? null;

  return { income: pick(found.income), expense: pick(found.expense), balance: pick(found.balance) };
}

function overrideTerm(term: TerminologyTerm, lit: LiteralTerm | null): TerminologyTerm {
  if (!lit) return term;
  return {
    ...term,
    term: lit.literal,
    label: lit.literal,
    singular: lit.literal,
    confidence: "HIGH",
    adaptive: true,
    source_text: lit.source_text,
    source_page: lit.source_page,
    source_terms: [lit.literal, ...term.source_terms.filter((t) => t !== lit.literal)],
    occurrences: Math.max(term.occurrences, lit.occurrences),
  };
}

/**
 * Aplica a terminologia literal por cima do perfil semântico.
 * NÃO toca em nenhum campo canônico: apenas rótulos de apresentação.
 */
export function applyLiteralTerminology(profile: TerminologyProfile, pages: TerminologyPage[]): TerminologyProfile {
  const lit = detectLiteralTerminology(pages);
  if (!lit.income && !lit.expense && !lit.balance) return profile;
  return {
    ...profile,
    income: overrideTerm(profile.income, lit.income),
    expense: overrideTerm(profile.expense, lit.expense),
    balance: overrideTerm(profile.balance, lit.balance),
    confidence: "HIGH",
    adaptive: true,
  };
}

/* ------------------------------------------------------------------ *
 * 2. DOCUMENT_COMPLETE_READ
 * ------------------------------------------------------------------ */

export type DocumentReadReport = {
  stage: "DOCUMENT_COMPLETE_READ";
  complete: boolean;
  total_pages: number;
  processed_pages: number;
  pages_with_content: number;
  extracted_transactions: number;
  ignored_headers: number;
  ignored_footers: number;
  source_provenance: number;
  terminology_profile: {
    adaptive: boolean;
    confidence: string;
    income: string;
    expense: string;
    balance: string;
    detected_columns: string[];
  };
  reconciliation_status: string;
  period_identified: boolean;
  transfers_separated: number;
  unresolved: string[];
  candidate_rows: number;
  unparsed_rows: { page: number; text: string; reason: string }[];
  pages_without_text: number[];
};

const HEADER_LINE = /(data|descri[cç][aã]o|hist[oó]rico)\b.*\b(valor|saldo|tipo|d[eé]bito|cr[eé]dito)/i;
const FOOTER_LINE = /(p[aá]gina\s*\d+|www\.|cnpj|ouvidoria|sac\b|central de atendimento|documento gerado)/i;

export function buildDocumentReadReport(args: {
  pages: TerminologyPage[];
  totalPages: number;
  transactions: FinancialTransaction[];
  terminologyProfile: TerminologyProfile;
  reconciliationReason: string;
  periodStart: string | null;
  periodEnd: string | null;
  candidateRows?: number;
  unparsedRows?: { page: number; text: string; reason: string }[];
  pagesWithoutText?: number[];
}): DocumentReadReport {
  const pages = args.pages ?? [];
  let headers = 0;
  let footers = 0;
  let withContent = 0;

  for (const p of pages) {
    const lines = (p?.text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length) withContent++;
    for (const l of lines) {
      if (HEADER_LINE.test(l)) headers++;
      else if (FOOTER_LINE.test(l)) footers++;
    }
  }

  const withProvenance = args.transactions.filter((t) => t.source_page !== null && !!t.source_text).length;
  const transfers = args.transactions.filter((t) => t.flow_type === "INTERNAL_TRANSFER").length;
  const periodIdentified = !!(args.periodStart && args.periodEnd);

  const unresolved: string[] = [];
  if (pages.length < args.totalPages) unresolved.push("PAGES_NOT_PROCESSED");
  if ((args.pagesWithoutText?.length ?? 0) > 0) unresolved.push("PAGES_WITHOUT_TEXT_LAYER");
  if (!args.transactions.length) unresolved.push("NO_TRANSACTIONS_EXTRACTED");
  if (withProvenance !== args.transactions.length) unresolved.push("PROVENANCE_INCOMPLETE");
  if (!periodIdentified) unresolved.push("PERIOD_NOT_IDENTIFIED");
  if (args.reconciliationReason === "RECONCILIATION_WARNING") unresolved.push("RECONCILIATION_WARNING");
  if ((args.unparsedRows?.length ?? 0) > 0) unresolved.push("UNPARSED_FINANCIAL_ROWS");

  return {
    stage: "DOCUMENT_COMPLETE_READ",
    complete: unresolved.length === 0,
    total_pages: Math.max(args.totalPages, pages.length),
    processed_pages: pages.length,
    pages_with_content: withContent,
    extracted_transactions: args.transactions.length,
    ignored_headers: headers,
    ignored_footers: footers,
    source_provenance: withProvenance,
    terminology_profile: {
      adaptive: args.terminologyProfile.adaptive,
      confidence: args.terminologyProfile.confidence,
      income: args.terminologyProfile.income.term,
      expense: args.terminologyProfile.expense.term,
      balance: args.terminologyProfile.balance.term,
      detected_columns: args.terminologyProfile.detected_columns,
    },
    reconciliation_status: args.reconciliationReason,
    period_identified: periodIdentified,
    transfers_separated: transfers,
    unresolved,
    candidate_rows: args.candidateRows ?? args.transactions.length,
    unparsed_rows: args.unparsedRows ?? [],
    pages_without_text: args.pagesWithoutText ?? [],
  };
}

/* ------------------------------------------------------------------ *
 * 3. FATO / OBSERVAÇÃO / OPORTUNIDADE
 * ------------------------------------------------------------------ */

export type FinancialOutput = {
  kind: "FACT" | "OBSERVATION" | "OPPORTUNITY";
  category: string;
  text: string;
  classification: string;
  source_transaction_ids: string[];
  saving_label: string | null;
};

/**
 * Separa explicitamente os três tipos de saída. Fatos e observações existem
 * para todas as categorias de gasto; oportunidade só para o que o Opportunity
 * Engine já validou como discricionário e seguro.
 */
export function buildOutputTriad(args: {
  transactions: FinancialTransaction[];
  opportunities: OpportunityRecord[];
  expenseTerm: string;
}): FinancialOutput[] {
  const debits = args.transactions.filter((t) => t.direction === "debit" && t.flow_type !== "INTERNAL_TRANSFER");
  const byCategory = new Map<string, { cents: number; ids: string[]; types: Set<string> }>();
  for (const t of debits) {
    const cat = t.category || "Outros";
    const g = byCategory.get(cat) ?? { cents: 0, ids: [], types: new Set<string>() };
    g.cents += t.amount_cents;
    g.ids.push(t.id);
    g.types.add(classifyExpenseType(t));
    byCategory.set(cat, g);
  }

  const out: FinancialOutput[] = [];
  const term = args.expenseTerm.toLowerCase();

  for (const [category, g] of [...byCategory.entries()].sort((a, b) => b[1].cents - a[1].cents)) {
    const classification = g.types.size > 1 ? "MIXED" : [...g.types][0] ?? "UNKNOWN";
    out.push({
      kind: "FACT",
      category,
      text: `${category} representou ${centsToBRL(g.cents)} em ${term}.`,
      classification,
      source_transaction_ids: g.ids,
      saving_label: null,
    });
    if (classification === "ESSENTIAL" || classification === "CONTRACTUAL") {
      out.push({
        kind: "OBSERVATION",
        category,
        text: `${category} foi classificada como despesa essencial/obrigatória no período — analisada, mas não tratada como oportunidade de corte.`,
        classification,
        source_transaction_ids: g.ids,
        saving_label: null,
      });
    } else if (classification === "DISCRETIONARY") {
      out.push({
        kind: "OBSERVATION",
        category,
        text: `${category} foi uma despesa discricionária no período.`,
        classification,
        source_transaction_ids: g.ids,
        saving_label: null,
      });
    }
  }

  for (const o of args.opportunities) {
    out.push({
      kind: "OPPORTUNITY",
      category: o.category,
      text: o.calculated_saving_cents !== null
        ? o.recommendation
        : `Vale avaliar se os gastos de ${o.category} (${centsToBRL(o.total_cents)}) eram realmente necessários neste período.`,
      classification: o.classification,
      source_transaction_ids: o.source_transaction_ids,
      saving_label: o.saving_label,
    });
  }

  return out;
}
