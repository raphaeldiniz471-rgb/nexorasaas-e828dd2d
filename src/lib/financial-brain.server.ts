/**
 * NEXORA FINANCIAL BRAIN
 * DATA TRUTH -> BUSINESS LOGIC -> (depois) AI INTELLIGENCE
 * Nenhum número é inventado: tudo vem do documento ou de cálculo determinístico.
 */
import {
  normDate,
  normValue,
  categorize,
  cleanDesc,
  detectMethod,
  isPlausibleDate,
  isValidAmount,
  isMeaningfulDescription,
  parseStatement,
} from "./finance-parser.server";
import type { ExtractedPage, FinancialFormat } from "./financial-ingestion.server";

export type Direction = "credit" | "debit" | "UNKNOWN";

export type FinancialTransaction = {
  id: string;
  date: string;
  description: string;
  amount: number; // sempre positivo
  direction: Direction;
  category: string;
  method: string;
  source_document_id: string | null;
  source_page: number | null;
  source_text: string | null;
  confidence: number;
};

export type StatementInfo = {
  period_start: string | null;
  period_end: string | null;
  institution: string | null;
  account: string | null;
  currency: string;
  opening_balance: number | null;
  closing_balance: number | null;
};

export type FinancialExtractionResult = {
  statement: StatementInfo;
  transactions: FinancialTransaction[];
  warnings: string[];
  source_references: { page: number; text: string }[];
};

const INSTITUTIONS = [
  "nubank", "itau", "itaú", "bradesco", "santander", "banco do brasil", "caixa",
  "inter", "c6", "picpay", "mercado pago", "sicoob", "sicredi", "btg", "original", "neon", "will bank",
];

const CREDIT_HINTS = /(cr[eé]dito em conta|dep[oó]sito|sal[aá]rio|salario|recebid|rendimento|estorno|reembolso|entrada|provento|transfer[eê]ncia recebida|pix recebido|\bcr\b|\bc\b$)/i;
const DEBIT_HINTS = /(d[eé]bito|compra|pagamento|saque|tarifa|juros|iof|anuidade|multa|boleto|pix enviado|transfer[eê]ncia enviada|\bdb\b|\bd\b$)/i;

const MONEY = /(?:R\$\s?)?-?\(?\d{1,3}(?:\.\d{3})+,\d{2}\)?|(?:R\$\s?)?-?\(?\d+,\d{2}\)?|-?\d+\.\d{2}(?![\d.])/;
const DATE_RE = /(\d{2}[/.-]\d{2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2})/;

function uid(seed: string, i: number): string {
  let h = 2166136261;
  const s = `${seed}#${i}`;
  for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); }
  return `tx_${(h >>> 0).toString(16)}_${i}`;
}

export function classifyTransaction(description: string, rawSigned: number | null, lineContext: string): { direction: Direction; category: string; method: string } {
  const ctx = `${description} ${lineContext}`;
  let direction: Direction = "UNKNOWN";
  if (rawSigned !== null && rawSigned < 0) direction = "debit";
  else if (DEBIT_HINTS.test(ctx)) direction = "debit";
  else if (CREDIT_HINTS.test(ctx)) direction = "credit";
  return { direction, category: categorize(description), method: detectMethod(description) };
}

export function validateTransaction(tx: FinancialTransaction): boolean {
  return (
    !!tx.date && isPlausibleDate(tx.date) &&
    isMeaningfulDescription(tx.description) &&
    isValidAmount(tx.amount)
  );
}

/** Extrai transações com proveniência (página + trecho original). */
export function normalizeTransactions(
  pages: ExtractedPage[],
  opts: { documentId?: string | null; format: FinancialFormat }
): FinancialTransaction[] {
  const out: FinancialTransaction[] = [];

  if (opts.format === "OFX") {
    const text = pages.map((p) => p.text).join("\n");
    parseStatement(text).forEach((t, i) => {
      const tx: FinancialTransaction = {
        id: uid(t.description + t.date, i),
        date: t.date,
        description: t.description,
        amount: Math.abs(t.value),
        direction: t.value < 0 ? "debit" : "credit",
        category: categorize(t.description),
        method: t.method,
        source_document_id: opts.documentId ?? null,
        source_page: 1,
        source_text: `${t.date} ${t.description} ${t.value}`,
        confidence: 0.98,
      };
      if (validateTransaction(tx)) out.push(tx);
    });
    return out;
  }

  let idx = 0;
  for (const page of pages) {
    const lines = page.text.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.length > 400) continue;
      const dm = line.match(DATE_RE);
      if (!dm) continue;
      const date = normDate(dm[1]!);
      if (!date || !isPlausibleDate(date)) continue;
      const money = [...line.matchAll(new RegExp(MONEY.source, "g"))].pop();
      if (!money) continue;
      const signed = normValue(money[0]!);
      if (signed === null || !isValidAmount(signed)) continue;
      const description = cleanDesc(line.replace(dm[0]!, "").replace(money[0]!, ""));
      if (!isMeaningfulDescription(description)) continue;
      const { direction, category, method } = classifyTransaction(description, signed, line);
      const tx: FinancialTransaction = {
        id: uid(line, idx++),
        date,
        description,
        amount: Math.abs(signed),
        direction,
        category,
        method,
        source_document_id: opts.documentId ?? null,
        source_page: page.pageNumber,
        source_text: line.slice(0, 240),
        confidence: direction === "UNKNOWN" ? 0.6 : 0.9,
      };
      if (validateTransaction(tx)) out.push(tx);
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function extractStatementInfo(fullText: string, txs: FinancialTransaction[]): StatementInfo {
  const low = fullText.toLowerCase();
  const institution = INSTITUTIONS.find((b) => low.includes(b)) ?? null;

  const opening = matchBalance(fullText, /(saldo\s+(?:anterior|inicial)|opening\s+balance)/i);
  const closing = matchBalance(fullText, /(saldo\s+(?:final|atual|em conta)|closing\s+balance)/i);

  const dates = txs.map((t) => t.date).sort();
  const acc = fullText.match(/(?:conta|account)[^\n\d]{0,20}([\d]{3,}[-\d]*)/i);

  return {
    period_start: dates[0] ?? null,
    period_end: dates[dates.length - 1] ?? null,
    institution,
    account: acc?.[1] ?? null,
    currency: /R\$|BRL|reais/i.test(fullText) ? "BRL" : "UNKNOWN",
    opening_balance: opening,
    closing_balance: closing,
  };
}

function matchBalance(text: string, label: RegExp): number | null {
  const lines = text.split(/\r?\n/);
  for (const l of lines) {
    if (!label.test(l)) continue;
    const m = l.match(new RegExp(MONEY.source));
    if (m) {
      const v = normValue(m[0]!);
      if (v !== null) return v;
    }
  }
  return null;
}

export function calculateFinancialMetrics(txs: FinancialTransaction[]) {
  const credits = txs.filter((t) => t.direction === "credit");
  const debits = txs.filter((t) => t.direction === "debit");
  const unknown = txs.filter((t) => t.direction === "UNKNOWN");
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const total_income = r2(credits.reduce((s, t) => s + t.amount, 0));
  const total_expenses = r2(debits.reduce((s, t) => s + t.amount, 0));
  const category_totals: Record<string, number> = {};
  for (const t of debits) category_totals[t.category] = r2((category_totals[t.category] ?? 0) + t.amount);
  return {
    total_income,
    total_expenses,
    net_result: r2(total_income - total_expenses),
    transaction_count: txs.length,
    unknown_direction_count: unknown.length,
    average_transaction: txs.length ? r2(txs.reduce((s, t) => s + t.amount, 0) / txs.length) : 0,
    category_totals,
  };
}

export function reconcileStatement(statement: StatementInfo, metrics: { total_income: number; total_expenses: number }) {
  if (statement.opening_balance === null || statement.closing_balance === null) {
    return { reconciled: false, reason: "INSUFFICIENT_DATA" as const, difference: null as number | null };
  }
  const expected = statement.opening_balance + metrics.total_income - metrics.total_expenses;
  const difference = Math.round((statement.closing_balance - expected) * 100) / 100;
  if (Math.abs(difference) <= 0.02) return { reconciled: true, reason: "OK" as const, difference: 0 };
  return { reconciled: false, reason: "RECONCILIATION_WARNING" as const, difference };
}

export function detectFinancialAnomalies(txs: FinancialTransaction[]) {
  const anomalies: { type: string; message: string; tx_id?: string }[] = [];
  const debits = txs.filter((t) => t.direction === "debit");
  if (debits.length >= 4) {
    const avg = debits.reduce((s, t) => s + t.amount, 0) / debits.length;
    for (const t of debits) {
      if (t.amount > avg * 5) anomalies.push({ type: "OUTLIER", message: `Valor muito acima da média: ${t.description}`, tx_id: t.id });
    }
  }
  const seen = new Map<string, number>();
  for (const t of txs) {
    const k = `${t.date}|${t.amount}|${t.description}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  for (const [k, n] of seen) if (n > 1) anomalies.push({ type: "POSSIBLE_DUPLICATE", message: `Possível duplicidade (${n}x): ${k.split("|")[2]}` });
  const unknown = txs.filter((t) => t.direction === "UNKNOWN").length;
  if (unknown) anomalies.push({ type: "UNKNOWN_DIRECTION", message: `${unknown} transações sem direção comprovável (crédito/débito).` });
  return anomalies;
}

export function buildFinancialContext(result: FinancialExtractionResult) {
  const metrics = calculateFinancialMetrics(result.transactions);
  const reconciliation = reconcileStatement(result.statement, metrics);
  const anomalies = detectFinancialAnomalies(result.transactions);
  return { statement: result.statement, metrics, reconciliation, anomalies, warnings: result.warnings };
}
