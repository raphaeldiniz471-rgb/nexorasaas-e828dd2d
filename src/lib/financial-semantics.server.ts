/**
 * NEXORA — FINANCIAL SEMANTIC INTEGRITY LAYER
 *
 * Camada determinística entre o Financial Brain e a UI/IA.
 * Regras absolutas:
 *  - Nunca inventar merchant, categoria, recorrência ou economia.
 *  - Datas são date-only (YYYY-MM-DD) e NUNCA passam por conversão de timezone.
 *  - Todo insight numérico nasce de um contrato calculado em centavos.
 *  - Na dúvida: null / UNKNOWN / NEEDS_REVIEW.
 */

import type { FinancialTransaction } from "./financial-brain.server";
import { categorize } from "./finance-parser.server";

/* ------------------------------------------------------------------ *
 * 1. DATE INTEGRITY (date-only, sem timezone)
 * ------------------------------------------------------------------ */

export { isDateOnly, dateParts, formatDateBR, monthKey, daysBetween } from "./date-only";
import { isDateOnly, monthKey, daysBetween } from "./date-only";

/* ------------------------------------------------------------------ *
 * 2. TABLE HEADER DETECTION (anti contaminação)
 * ------------------------------------------------------------------ */

const COLUMN_WORDS = [
  /\bdata\b/i,
  /\bdescri[cç][aã]o\b/i,
  /\bhist[oó]rico\b/i,
  /\bvalor\b/i,
  /\btipo\b/i,
  /\bforma de pagamento\b/i,
  /\bpagamento\s*$/i,
  /\bsaldo\b/i,
  /\bd[eé]bito\/cr[eé]dito\b/i,
  /\bdocumento\b/i,
  /\blan[cç]amento\b/i,
];

/** Conta quantos nomes de coluna aparecem no texto. */
export function columnWordHits(text: string): number {
  let hits = 0;
  for (const re of COLUMN_WORDS) if (re.test(text)) hits++;
  return hits;
}

/**
 * TABLE_HEADER: linha que combina múltiplos nomes de coluna e não carrega
 * conteúdo financeiro próprio (sem valor monetário associado a transação).
 */
export function isTableHeader(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  return columnWordHits(t) >= 3;
}

/* ------------------------------------------------------------------ *
 * 2.1 TOTALIZER DETECTION (resumo do documento != transação)
 * ------------------------------------------------------------------ */

const TOTALIZER_DATE_PREFIX = /^\s*\d{1,2}[/.\-]\d{1,2}(?:[/.\-]\d{2,4})?\b/;
const TOTALIZER_EXPLICIT = /^(total|totais|subtotal|resumo|totalizador)\b/i;
const TOTALIZER_BALANCE =
  /^(quanto sobrou|saldo(?: inicial| final| atual| restante| dispon[ií]vel| em conta)?|resultado(?: l[ií]quido)?|l[ií]quido|restante)$/i;
const TOTALIZER_FLOW =
  /^(sal[aá]rio|salario|receitas?|entradas?|cr[eé]ditos?|creditos?|proventos?|recebimentos?|renda|ganhos?|dep[oó]sitos?|faturamento|gastos?|despesas?|sa[ií]das?|saidas?|d[eé]bitos?|debitos?|custos?|desembolsos?)$/i;
const TOTALIZER_LINE =
  /^\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9\s/().-]{2,44}?)\s*[:\-–]?\s*(?:R\$\s*)?-?\(?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})\)?\s*[DC]?\s*$/i;

/**
 * TOTALIZADOR: linha "rótulo + valor" que resume o documento
 * (ex.: "Gastos 740,00", "Saldo restante 5.260,00").
 * Nunca é uma transação e nunca é continuação de uma transação.
 */
export function isTotalizerLine(line: string): boolean {
  const t = (line ?? "").trim();
  if (!t || TOTALIZER_DATE_PREFIX.test(t)) return false;
  const m = t.match(TOTALIZER_LINE);
  if (!m) return false;
  const label = m[1]!.replace(/\s+/g, " ").trim();
  return TOTALIZER_EXPLICIT.test(label) || TOTALIZER_BALANCE.test(label) || TOTALIZER_FLOW.test(label);
}

/**
 * Remove o rabicho de cabeçalho grudado no fim de uma linha de transação
 * (cabeçalho repetido em páginas posteriores / layout quebrado).
 */
export function stripHeaderContamination(text: string): string {
  let out = text;
  const tail =
    /\s+(data\b[\s\S]*|descri[cç][aã]o\s+valor[\s\S]*|valor\s+tipo[\s\S]*|forma de pagamento[\s\S]*|saldo\s*$)/i;
  for (let i = 0; i < 3; i++) {
    const before = out;
    const m = out.match(tail);
    if (m && columnWordHits(m[0]!) >= 2) out = out.slice(0, m.index).trim();
    if (out === before) break;
  }
  return out.replace(/\s{2,}/g, " ").trim();
}

/* ------------------------------------------------------------------ *
 * 3. DESCRIPTION -> merchant / category
 * ------------------------------------------------------------------ */

export type SemanticParts = {
  raw_description: string;
  normalized_description: string;
  merchant: string | null;
  category: string;
};

const CATEGORY_BY_PREFIX: [RegExp, string][] = [
  [/^transfer[eê]ncia/i, "Transferência interna"],
  [/^aluguel/i, "Moradia"],
  [/^condom[ií]nio/i, "Moradia"],
  [/^(energia( el[eé]trica)?|luz|[aá]gua|g[aá]s|internet|telefone)/i, "Moradia/Utilidades"],
  [/^(mercado|supermercado|hortifruti|padaria)/i, "Alimentação"],
  [/^(fast food|restaurante|lanche|delivery|caf[eé])/i, "Alimentação"],
  [/^roupas?/i, "Roupas"],
  [/^(combust[ií]vel|posto|uber|transporte|estacionamento|pedagio|ped[aá]gio)/i, "Transporte"],
  [/^(plano de sa[uú]de|farm[aá]cia|cl[ií]nica|academia|dentista|hospital)/i, "Saúde"],
  [/^(manuten[cç][aã]o|servi[cç]o|consultoria|assinatura de software|software)/i, "Serviços"],
  [/^(sal[aá]rio|freelance|honor[aá]rios|receita|rendimento|dividendo)/i, "Receitas"],
  [/^(tarifa|iof|juros|anuidade|multa|encargo)/i, "Taxas"],
  [/^(educa[cç][aã]o|curso|faculdade|escola|mensalidade)/i, "Educação"],
  [/^(lazer|cinema|streaming|viagem)/i, "Lazer"],
];

/** Termos que NÃO são estabelecimento — não podem virar merchant. */
const GENERIC_MERCHANT =
  /^(conta( (reserva|corrente|poupan[cç]a|mensal|de luz|de [aá]gua))?|mensal|mensalidade|poupan[cç]a|reserva|d[eé]bito|cr[eé]dito|pix|ted|doc|transfer[eê]ncia|tarifa|pagamento|compra|saque|dep[oó]sito|diversos|outros|n[aã]o identificado)$/i;

const SPLIT_RE = /\s+[—–\-]\s+/;

/** Colunas "Tipo" e "Forma de pagamento" grudadas no fim da descrição. */
const TRAILING_META =
  /\s+(d[eé]bito|cr[eé]dito|pix|boleto|ted|doc|dinheiro|saque|transfer[eê]ncia( banc[aá]ria)?|cart[aã]o(\s+de)?\s+(cr[eé]dito|d[eé]bito)|autom[aá]tico)\s*$/i;

/** Sobra inválida: uma palavra só, ou terminando em preposição/artigo. */
function isTruncatedRemainder(s: string): boolean {
  const words = s.split(/\s+/).filter(Boolean);
  return words.length < 2 || /^(de|da|do|das|dos|em|no|na|para|por|com|a|o|e)$/i.test(words[words.length - 1]!);
}

export function stripTrailingMeta(text: string): string {
  let out = text.trim();
  for (let i = 0; i < 4; i++) {
    const next = out.replace(TRAILING_META, "").trim();
    // Nunca truncar a descrição real do documento: metadado só é removido
    // quando a sobra continua sendo uma descrição legível.
    if (next === out || next.length < 3 || isTruncatedRemainder(next)) break;
    out = next;
  }
  return out;
}

/** Só normaliza caixa quando o texto vem TODO em maiúsculas (ruído de extrato). */
function titleCasePreserve(s: string): string {
  const hasLower = /[a-zà-ÿ]/.test(s);
  if (hasLower) return s.replace(/\s{2,}/g, " ").trim();
  return s
    .split(/\s+/)
    .map((w) => (w.length <= 2 && /^[a-zà-ÿ]+$/i.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ")
    .replace(/\b(de|da|do|das|dos|e)\b/gi, (m) => m.toLowerCase());
}

/** Merchant válido: evidência textual real, nunca genérico e nunca inventado. */
export function isValidMerchant(candidate: string | null | undefined): boolean {
  const c = (candidate ?? "").trim();
  if (c.length < 3) return false;
  if (GENERIC_MERCHANT.test(c)) return false;
  const letters = (c.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  if (letters < 3) return false;
  if (columnWordHits(c) >= 2) return false;
  return true;
}

/**
 * Separa descrição bruta em partes semânticas.
 * Sem evidência de estabelecimento -> merchant = null.
 */
export function parseSemanticParts(rawDescription: string, opts?: { flow_type?: string; method?: string }): SemanticParts {
  const raw = (rawDescription ?? "").trim();
  const clean = stripTrailingMeta(stripHeaderContamination(raw));
  const parts = clean.split(SPLIT_RE).map((p) => p.trim()).filter(Boolean);

  const head = parts[0] ?? clean;
  const tail = parts.length > 1 ? parts.slice(1).join(" ").trim() : "";

  let category = "Outros";
  for (const [re, cat] of CATEGORY_BY_PREFIX) {
    if (re.test(head)) { category = cat; break; }
  }
  if (category === "Outros") category = categorize(clean);

  const isTransfer = opts?.flow_type === "INTERNAL_TRANSFER" || /^transfer[eê]ncia/i.test(head);
  if (isTransfer) category = "Transferência interna";

  let merchant: string | null = null;
  if (!isTransfer) {
    // Sem separador explícito, o restante do histórico após o termo de categoria
    // ("Roupas Urban Store") é evidência textual do estabelecimento.
    let remainder = "";
    if (!tail && parts.length === 1) {
      const prefix = CATEGORY_BY_PREFIX.find(([re]) => re.test(head));
      if (prefix) {
        const m = head.match(prefix[0]);
        remainder = m ? head.slice((m.index ?? 0) + m[0].length).trim() : "";
      }
    }
    const candidate = tail || remainder || (parts.length === 1 && !CATEGORY_BY_PREFIX.some(([re]) => re.test(head)) ? head : "");
    const cleaned = candidate.replace(/\b(ltda|me|epp|s\.?a\.?)\b\.?/gi, "").replace(/\s{2,}/g, " ").trim();
    if (isValidMerchant(cleaned)) merchant = titleCasePreserve(cleaned);
  }

  const normalized_description = titleCasePreserve(clean).slice(0, 120);
  return { raw_description: raw, normalized_description, merchant, category };
}

/* ------------------------------------------------------------------ *
 * 4. MERCHANT GROUPING
 * ------------------------------------------------------------------ */

const stripAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Chave canônica de agrupamento. Só normaliza variações evidentes do mesmo nome. */
export function merchantGroupKey(merchant: string): string {
  return stripAccents(merchant)
    .toLowerCase()
    .replace(/\s+[-—–]\s+(loja|filial|unidade|matriz)\b.*$/i, "")
    .replace(/\b(ltda|me|epp|sa)\b/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export type MerchantGroup = { name: string; total: number; total_cents: number; count: number; avg: number };

/**
 * Agrupa APENAS merchants reais. Exclui transferências, tarifas e itens sem merchant.
 * Ordenação documentada: nº de transações desc -> total desc -> nome asc.
 */
export function groupMerchants(txs: FinancialTransaction[], limit = 8): MerchantGroup[] {
  const map = new Map<string, { name: string; cents: number; count: number }>();
  for (const t of txs) {
    if (t.direction !== "debit") continue;
    if (t.flow_type === "INTERNAL_TRANSFER" || t.flow_type === "FEE") continue;
    const merchant = (t as FinancialTransaction & { merchant?: string | null }).merchant
      ?? parseSemanticParts(t.description, { flow_type: t.flow_type }).merchant;
    if (!merchant || !isValidMerchant(merchant)) continue;
    const key = merchantGroupKey(merchant);
    if (!key) continue;
    const cur = map.get(key) ?? { name: merchant, cents: 0, count: 0 };
    cur.cents += t.amount_cents;
    cur.count += 1;
    if (merchant.length < cur.name.length) cur.name = merchant;
    map.set(key, cur);
  }
  return [...map.values()]
    .map((v) => ({
      name: v.name,
      total: Math.round(v.cents) / 100,
      total_cents: v.cents,
      count: v.count,
      avg: Math.round(v.cents / v.count) / 100,
    }))
    .sort((a, b) => b.count - a.count || b.total_cents - a.total_cents || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/* ------------------------------------------------------------------ *
 * 5. RECURRENCE (conservador)
 * ------------------------------------------------------------------ */

export type RecurrenceLevel = "RECURRENCE_NONE" | "RECURRENCE_POSSIBLE" | "RECURRENCE_CONFIRMED";

export type RecurrenceResult = {
  name: string;
  value: number;
  frequency: "Mensal" | "Semanal" | "Indefinida";
  level: RecurrenceLevel;
  occurrences: number;
  months: string[];
};

/**
 * Só confirma recorrência com evidência temporal multi-período:
 *  - >= 3 meses distintos com 1 ocorrência similar cada -> CONFIRMED (Mensal)
 *  - 2 meses distintos -> POSSIBLE
 *  - tudo no mesmo mês -> NONE (jamais "Mensal")
 */
export function detectRecurrence(txs: FinancialTransaction[]): RecurrenceResult[] {
  const groups = new Map<string, FinancialTransaction[]>();
  for (const t of txs) {
    if (t.direction !== "debit") continue;
    if (t.flow_type === "INTERNAL_TRANSFER") continue;
    const merchant = (t as FinancialTransaction & { merchant?: string | null }).merchant
      ?? parseSemanticParts(t.description, { flow_type: t.flow_type }).merchant;
    // Sem merchant, a própria descrição literal repetida é evidência documental
    // suficiente para AGRUPAR (a confirmação de recorrência continua exigindo
    // 3 meses distintos e valores estáveis).
    const key = merchant ? merchantGroupKey(merchant) : merchantGroupKey(t.description);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const out: RecurrenceResult[] = [];
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const months = [...new Set(sorted.map((t) => monthKey(t.date)))].sort();
    const cents = sorted.map((t) => t.amount_cents);
    const avg = cents.reduce((a, b) => a + b, 0) / cents.length;
    const stable = cents.every((c) => Math.abs(c - avg) / avg <= 0.15);
    const merchant = (sorted[0] as FinancialTransaction & { merchant?: string | null }).merchant
      ?? parseSemanticParts(sorted[0]!.description, { flow_type: sorted[0]!.flow_type }).merchant
      ?? sorted[0]!.description;

    let level: RecurrenceLevel = "RECURRENCE_NONE";
    let frequency: RecurrenceResult["frequency"] = "Indefinida";

    if (stable && months.length >= 3) {
      level = "RECURRENCE_CONFIRMED";
      frequency = "Mensal";
    } else if (stable && months.length === 2) {
      level = "RECURRENCE_POSSIBLE";
      frequency = "Indefinida";
    } else if (stable && months.length === 1 && sorted.length >= 4) {
      // várias cobranças idênticas dentro de um único mês, com cadência semanal comprovável
      const gaps: number[] = [];
      for (let i = 1; i < sorted.length; i++) gaps.push(daysBetween(sorted[i - 1]!.date, sorted[i]!.date));
      const allWeekly = gaps.length >= 3 && gaps.every((g) => g >= 5 && g <= 9);
      if (allWeekly) { level = "RECURRENCE_CONFIRMED"; frequency = "Semanal"; }
      else level = "RECURRENCE_POSSIBLE";
    }

    if (level === "RECURRENCE_NONE") continue;
    out.push({
      name: merchant,
      value: Math.round(avg) / 100,
      frequency,
      level,
      occurrences: sorted.length,
      months,
    });
  }
  return out.sort((a, b) => b.value - a.value);
}

/* ------------------------------------------------------------------ *
 * 6/7. INSIGHT CONTRACTS (matemática determinística)
 * ------------------------------------------------------------------ */

export type InsightContract =
  | {
      type: "CATEGORY_REDUCTION";
      category: string;
      base_amount_cents: number;
      reduction_percent: number;
      projected_saving_cents: number;
    }
  | {
      type: "CATEGORY_CONCENTRATION";
      category: string;
      base_amount_cents: number;
      total_expenses_cents: number;
      share_percent: number;
    }
  | {
      type: "NET_RESULT";
      net_cents: number;
    };

export function buildCategoryReduction(category: string, baseCents: number, percent: number): InsightContract {
  const base = Math.round(baseCents);
  const pct = Math.round(percent);
  return {
    type: "CATEGORY_REDUCTION",
    category,
    base_amount_cents: base,
    reduction_percent: pct,
    projected_saving_cents: Math.round((base * pct) / 100),
  };
}

export const centsToBRL = (c: number): string =>
  `R$ ${(Math.round(c) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** O texto só é aceito se contiver exatamente os números do contrato. */
export function validateInsightText(text: string, contract: InsightContract): boolean {
  const has = (c: number) => text.includes(centsToBRL(c));
  if (contract.type === "CATEGORY_REDUCTION") {
    return has(contract.projected_saving_cents) && text.includes(`${contract.reduction_percent}%`);
  }
  if (contract.type === "CATEGORY_CONCENTRATION") return has(contract.base_amount_cents);
  return has(Math.abs(contract.net_cents));
}

export function renderInsight(contract: InsightContract): string | null {
  let text: string;
  if (contract.type === "CATEGORY_REDUCTION") {
    text = `Reduzir ${contract.reduction_percent}% em ${contract.category} liberaria ${centsToBRL(contract.projected_saving_cents)} no período.`;
  } else if (contract.type === "CATEGORY_CONCENTRATION") {
    text = `${contract.category} concentra ${contract.share_percent}% das despesas (${centsToBRL(contract.base_amount_cents)}).`;
  } else {
    text = contract.net_cents >= 0
      ? `Resultado positivo de ${centsToBRL(contract.net_cents)} no período.`
      : `Saída líquida de ${centsToBRL(Math.abs(contract.net_cents))} no período.`;
  }
  return validateInsightText(text, contract) ? text : null;
}

/* ------------------------------------------------------------------ *
 * 14. PRESENTATION VALIDATION
 * ------------------------------------------------------------------ */

export type PresentationIssue = { code: string; message: string };

export type PresentationInput = {
  summary: { totalSpent: number; totalReceived: number; balance: number; txCount: number };
  categories: { name: string; value: number }[];
  establishments: { name: string; total: number; count: number }[];
  gastosRecorrentes: { name: string; value: number; frequency: string }[];
  maioresCompras: { date: string; value: number }[];
  paymentMethods: { name: string; value: number }[];
  insights: { positives: string[]; negatives: string[]; suggestions: string[] };
  terminology?: { incomeLabel: string; expenseLabel: string; balanceLabel: string };
  chart?: { name: string; value: number; percentage: number }[];
  opportunities?: { category: string; calculated_saving_cents: number | null; recommendation: string }[];
};


export function validateFinancialPresentation(
  ui: PresentationInput,
  txs: FinancialTransaction[],
): { valid: boolean; issues: PresentationIssue[] } {
  const issues: PresentationIssue[] = [];
  const cents = (n: number) => Math.round(n * 100);

  const real = (t: FinancialTransaction) => t.flow_type !== "INTERNAL_TRANSFER";
  const expected = {
    expense: txs.filter((t) => t.direction === "debit" && real(t)).reduce((s, t) => s + t.amount_cents, 0),
    income: txs.filter((t) => t.direction === "credit" && real(t)).reduce((s, t) => s + t.amount_cents, 0),
  };

  if (cents(ui.summary.totalSpent) !== expected.expense)
    issues.push({ code: "EXPENSE_MISMATCH", message: `Gastos ${ui.summary.totalSpent} ≠ ${expected.expense / 100}` });
  if (cents(ui.summary.totalReceived) !== expected.income)
    issues.push({ code: "INCOME_MISMATCH", message: `Receitas ${ui.summary.totalReceived} ≠ ${expected.income / 100}` });
  if (cents(ui.summary.balance) !== expected.income - expected.expense)
    issues.push({ code: "BALANCE_MISMATCH", message: "Saldo inconsistente com as transações." });
  if (ui.summary.txCount !== txs.length)
    issues.push({ code: "COUNT_MISMATCH", message: "Contagem de transações divergente." });

  const catSum = ui.categories.reduce((s, c) => s + cents(c.value), 0);
  if (ui.categories.length && Math.abs(catSum - expected.expense) > 2)
    issues.push({ code: "CATEGORY_SUM_MISMATCH", message: "Soma das categorias ≠ total de gastos." });

  for (const e of ui.establishments) {
    if (!isValidMerchant(e.name)) issues.push({ code: "INVALID_MERCHANT", message: `Estabelecimento inválido: ${e.name}` });
    if (/transfer[eê]ncia|tarifa/i.test(e.name)) issues.push({ code: "TRANSFER_AS_MERCHANT", message: `Transferência/tarifa listada como estabelecimento: ${e.name}` });
    if (e.count < 1 || e.total <= 0) issues.push({ code: "MERCHANT_METRIC_INVALID", message: `Métrica inválida para ${e.name}` });
  }

  const monthsByTx = new Set(txs.map((t) => monthKey(t.date)));
  for (const r of ui.gastosRecorrentes) {
    if (r.frequency === "Mensal" && monthsByTx.size < 3)
      issues.push({ code: "FALSE_RECURRENCE", message: `Recorrência mensal sem evidência multi-período: ${r.name}` });
  }

  for (const c of ui.maioresCompras) {
    if (!isDateOnly(c.date)) issues.push({ code: "DATE_NOT_DATE_ONLY", message: `Data fora do formato date-only: ${c.date}` });
    if (!txs.some((t) => t.date === c.date && Math.abs(t.amount_cents - cents(c.value)) <= 1))
      issues.push({ code: "UNVERIFIED_PURCHASE", message: `Compra sem lastro nas transações: ${c.date}` });
  }

  const methodSum = ui.paymentMethods.reduce((s, m) => s + cents(m.value), 0);
  if (ui.paymentMethods.length && Math.abs(methodSum - expected.expense) > 2)
    issues.push({ code: "PAYMENT_METHOD_SUM_MISMATCH", message: "Soma das formas de pagamento ≠ total de gastos." });

  for (const t of txs) {
    if (!isDateOnly(t.date)) issues.push({ code: "TX_DATE_INVALID", message: `Transação com data inválida: ${t.date}` });
    if (t.source_text && columnWordHits(t.source_text) >= 3)
      issues.push({ code: "HEADER_CONTAMINATION", message: `source_text contaminado por cabeçalho: ${t.id}` });
  }

  // ADAPTIVE LAYER — terminologia, gráfico e oportunidades

  const term = ui.terminology;
  if (term) {
    for (const [k, v] of Object.entries(term)) {
      if (typeof v === "string" && !v.trim()) issues.push({ code: "EMPTY_LABEL", message: `Rótulo vazio: ${k}` });
    }
  }

  if (ui.chart?.length) {
    const chartSum = ui.chart.reduce((s, c) => s + cents(c.value), 0);
    if (Math.abs(chartSum - expected.expense) > 2)
      issues.push({ code: "CHART_SUM_MISMATCH", message: "Soma do gráfico ≠ total de despesas reais." });
    const pctSum = ui.chart.reduce((s, c) => s + c.percentage, 0);
    if (Math.abs(pctSum - 100) > 1.5)
      issues.push({ code: "CHART_PERCENT_MISMATCH", message: `Percentuais do gráfico somam ${pctSum}%.` });
    for (const c of ui.chart) {
      if (/transfer[eê]ncia/i.test(c.name))
        issues.push({ code: "CHART_TRANSFER_INCLUDED", message: `Transferência no gráfico de gastos: ${c.name}` });
    }
  }

  const ESSENTIAL_CATEGORY = /(moradia|utilidades|[aá]gua|energia|aluguel|imposto|sa[uú]de|supermercado)/i;
  for (const o of ui.opportunities ?? []) {
    if (ESSENTIAL_CATEGORY.test(o.category))
      issues.push({ code: "ESSENTIAL_AS_OPPORTUNITY", message: `Despesa essencial tratada como oportunidade: ${o.category}` });
    if (o.calculated_saving_cents === null && /(economi\w*|poupar\w*|reduzir\w*)[^.]{0,40}R\$\s?[\d.,]+/i.test(o.recommendation))
      issues.push({ code: "INVENTED_SAVING", message: `Economia sem cálculo determinístico: ${o.category}` });
  }

  for (const r of ui.gastosRecorrentes) {
    if (ESSENTIAL_CATEGORY.test(r.name))
      issues.push({ code: "ESSENTIAL_AS_RECURRING_OPPORTUNITY", message: `Despesa essencial listada como recorrência acionável: ${r.name}` });
  }

  for (const c of ui.categories) {
    if (ui.establishments.some((e) => merchantGroupKey(e.name) === merchantGroupKey(c.name)))
      issues.push({ code: "CATEGORY_AS_MERCHANT", message: `Categoria listada como estabelecimento: ${c.name}` });
  }

  return { valid: issues.length === 0, issues };
}

