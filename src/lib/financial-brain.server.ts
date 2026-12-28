/**
 * NEXORA FINANCIAL BRAIN
 * DATA TRUTH -> BUSINESS LOGIC -> (depois) AI INTELLIGENCE
 * Nenhum número é inventado: tudo vem do documento ou de cálculo determinístico.
 * Toda aritmética monetária é feita em centavos (inteiros) — sem erro de float.
 */
import {
  normDate,
  normValue,
  categorize,
  detectMethod,
  isPlausibleDate,
  isValidAmount,
  isMeaningfulDescription,
  parseStatement,
} from "./finance-parser.server";
import type { ExtractedPage, FinancialFormat } from "./financial-ingestion.server";
import { isTableHeader, isTotalizerLine, stripHeaderContamination, stripTrailingMeta, parseSemanticParts } from "./financial-semantics.server";

export type Direction = "credit" | "debit" | "UNKNOWN";

/** Semântica financeira: nem toda movimentação é receita/despesa real. */
export type FlowType =
  | "INCOME"
  | "EXPENSE"
  | "INTERNAL_TRANSFER"
  | "REFUND"
  | "FEE"
  | "UNKNOWN";

export type FinancialTransaction = {
  id: string;
  date: string;
  description: string;
  amount: number; // sempre positivo
  amount_cents: number;
  direction: Direction;
  flow_type: FlowType;
  affects_result: boolean;
  category: string;
  merchant: string | null;
  raw_description: string;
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

export type ExtractionCompleteness = {
  candidate_rows: number;
  parsed_rows: number;
  unparsed_rows: { page: number; text: string; reason: string }[];
};

const INSTITUTIONS = [
  "nubank", "itau", "itaú", "bradesco", "santander", "banco do brasil", "caixa",
  "inter", "c6", "picpay", "mercado pago", "sicoob", "sicredi", "btg", "original", "neon", "will bank",
];

const REFUND_HINTS = /(estorno|reembolso|devolu[cç][aã]o|chargeback|cancelamento de compra|compra cancelada)/i;
const TRANSFER_INTERNAL_HINTS = /(entre contas|contas pr[oó]prias|conta pr[oó]pria|mesma titularidade|mesmo titular|aplica[cç][aã]o autom|resgate autom|resgate de aplica|transfer[eê]ncia interna|poupan[cç]a|conta reserva|conta investimento|reserva de emerg)/i;
const FEE_HINTS = /(tarifa|anuidade|iof|juros|multa|encargo|manuten[cç][aã]o de conta|cesta de servi)/i;
const CREDIT_HINTS = /(cr[eé]dito em conta|dep[oó]sito|sal[aá]rio|salario|recebid|rendimento|entrada|provento|transfer[eê]ncia recebida|pix recebido|\bcr[eé]dito\b|\bcr\b|\bc\b$)/i;
const DEBIT_HINTS = /(d[eé]bito|compra|pagamento|saque|tarifa|juros|iof|anuidade|multa|boleto|pix enviado|transfer[eê]ncia enviada|\bdb\b|\bd\b$)/i;

/** Linhas estruturais do extrato — nunca são transações. */
const STRUCTURAL_LINE =
  /^(saldo|total|subtotal|sub-total|p[aá]gina|page|extrato|ag[eê]ncia|agencia|conta\s|ouvidoria|sac\b|central de|banco\s|data\s+hist|hist[oó]rico\s|lan[cç]amentos|per[ií]odo|cliente\s|cpf|cnpj|documento gerado|gerado eletronic)/i;
const STRUCTURAL_ANYWHERE = /(saldo\s+(anterior|inicial|final|atual|do dia|em conta)|p[aá]gina\s+\d+\s+de\s+\d+|gerad[oa] eletronicamente|ouvidoria)/i;

const MONEY_SRC = /(?:R\$\s?)?-?\(?\d{1,3}(?:\.\d{3})+,\d{2}\)?(?:\s*[DC](?![A-Za-zÀ-ÿ]))?|(?:R\$\s?)?-?\(?\d+,\d{2}\)?(?:\s*[DC](?![A-Za-zÀ-ÿ]))?|-?\d+\.\d{2}(?![\d.])(?:\s*[DC](?![A-Za-zÀ-ÿ]))?/;
const MONEY = new RegExp(MONEY_SRC.source);
const DATE_RE = /(\d{2}[/.-]\d{2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2})/;

export const toCents = (n: number): number => Math.round(n * 100);
export const fromCents = (c: number): number => Math.round(c) / 100;

function uid(seed: string, i: number): string {
  let h = 2166136261;
  const s = `${seed}#${i}`;
  for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); }
  return `tx_${(h >>> 0).toString(16)}_${i}`;
}

export function classifyFlow(context: string, direction: Direction): { flow_type: FlowType; affects_result: boolean } {
  if (TRANSFER_INTERNAL_HINTS.test(context)) return { flow_type: "INTERNAL_TRANSFER", affects_result: false };
  if (REFUND_HINTS.test(context)) return { flow_type: "REFUND", affects_result: true };
  if (FEE_HINTS.test(context)) return { flow_type: "FEE", affects_result: true };
  if (direction === "credit") return { flow_type: "INCOME", affects_result: true };
  if (direction === "debit") return { flow_type: "EXPENSE", affects_result: true };
  return { flow_type: "UNKNOWN", affects_result: false };
}

/**
 * Prioridade da direção (mais forte -> mais fraca):
 * 1) evidência de saldo acumulado  2) sinal explícito  3) estorno/reembolso
 * 4) pistas de débito              5) pistas de crédito
 */
export function classifyTransaction(
  description: string,
  rawSigned: number | null,
  lineContext: string,
  balanceDirection: Direction | null = null,
): { direction: Direction; category: string; method: string; flow_type: FlowType; affects_result: boolean } {
  const ctx = `${description} ${lineContext}`;
  let direction: Direction = "UNKNOWN";
  if (balanceDirection) direction = balanceDirection;
  else if (rawSigned !== null && rawSigned < 0) direction = "debit";
  else if (REFUND_HINTS.test(ctx)) direction = "credit";
  else if (DEBIT_HINTS.test(ctx)) direction = "debit";
  else if (CREDIT_HINTS.test(ctx)) direction = "credit";
  const flow = classifyFlow(ctx, direction);
  return { direction, category: categorize(ctx), method: detectMethod(ctx), ...flow };
}

export function validateTransaction(tx: FinancialTransaction): boolean {
  return (
    !!tx.date && isPlausibleDate(tx.date) &&
    isMeaningfulDescription(tx.description) &&
    isValidAmount(tx.amount)
  );
}

/** Limpeza conservadora: preserva a semântica do histórico bancário. */
function tidyDescription(raw: string): string {
  return raw
    .replace(/["']/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[-*•|,;:\s]+/, "")
    .replace(/[-*•|,;:\s]+$/, "")
    .trim()
    .slice(0, 120);
}

type TableSchema = { columns: string[]; credit: number; debit: number; balance: number };
type Row = { page: number; text: string; schema: TableSchema | null };

function tableSchema(line: string): TableSchema | null {
  if (!/[|;\t]/.test(line)) return null;
  const columns = line.split(/\s*[|;\t]\s*/).map((c) => c.trim().toLowerCase());
  const index = (re: RegExp) => columns.findIndex((c) => re.test(c));
  const credit = index(/^(cr[eé]dito|entrada|receita|recebimento|dep[oó]sito)s?$/i);
  const debit = index(/^(d[eé]bito|sa[ií]da|despesa|pagamento|gasto)s?$/i);
  const balance = index(/^(saldo|dispon[ií]vel|saldo dispon[ií]vel|saldo atual|saldo final)$/i);
  return credit >= 0 || debit >= 0 ? { columns, credit, debit, balance } : null;
}

/** Junta linhas de continuação (descrição quebrada em várias linhas / tabela partida entre páginas). */
function buildRows(pages: ExtractedPage[]): Row[] {
  const rows: Row[] = [];
  let current: Row | null = null;

  for (const page of pages) {
    let schema: TableSchema | null = null;
    for (const rawLine of page.text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.length > 400) continue;
      if (isTableHeader(line)) { schema = tableSchema(line) ?? schema; current = null; continue; }
      const isStructural = STRUCTURAL_LINE.test(line) || STRUCTURAL_ANYWHERE.test(line);
      const hasDate = DATE_RE.test(line);
      if (isStructural) { current = null; continue; }

      if (hasDate) {
        current = { page: page.pageNumber, text: line, schema };
        rows.push(current);
        continue;
      }
      // TOTALIZADOR: resumo do documento nunca é transação nem continuação.
      if (isTotalizerLine(line)) { current = null; continue; }
      // continuação: linha sem data que completa a anterior (descrição e/ou valor)
      if (current && current.text.length < 300) {
        if (isTableHeader(line)) { current = null; continue; }
        current.text = `${current.text} ${line}`.trim();
        continue;
      }
      current = null;
    }
  }
  return rows;
}

type MoneyToken = { raw: string; value: number; explicitDirection: Direction | null };

function moneyTokens(text: string): MoneyToken[] {
  const out: MoneyToken[] = [];
  for (const m of text.matchAll(new RegExp(MONEY_SRC.source, "g"))) {
    const v = normValue(m[0]!);
    if (v !== null) {
      const suffix = m[0]!.trim().match(/([DC])$/i)?.[1]?.toUpperCase();
      out.push({ raw: m[0]!, value: v, explicitDirection: suffix === "D" ? "debit" : suffix === "C" ? "credit" : null });
    }
  }
  return out;
}

function findOpeningBalance(fullText: string): number | null {
  return matchBalance(fullText, /(saldo\s+(?:anterior|inicial)|opening\s+balance)/i);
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
      const cents = Math.abs(toCents(t.value));
      const direction: Direction = t.value < 0 ? "debit" : "credit";
      const flow = classifyFlow(t.description, direction);
      const tx: FinancialTransaction = {
        id: uid(t.description + t.date, i),
        date: t.date,
        description: tidyDescription(t.description),
        amount: fromCents(cents),
        amount_cents: cents,
        direction,
        ...flow,
        category: parseSemanticParts(t.description, { flow_type: flow.flow_type }).category,
        merchant: parseSemanticParts(t.description, { flow_type: flow.flow_type }).merchant,
        raw_description: t.description,
        method: t.method,
        source_document_id: opts.documentId ?? null,
        source_page: 1,
        source_text: stripHeaderContamination(`${t.date} ${t.description} ${t.value}`),
        confidence: 0.98,
      };
      if (validateTransaction(tx)) out.push(tx);
    });
    return out;
  }

  const fullText = pages.map((p) => p.text).join("\n");
  let running = findOpeningBalance(fullText);
  const rows = buildRows(pages);

  let idx = 0;
  for (const row of rows) {
    const line = row.text;
    const dm = line.match(DATE_RE);
    if (!dm) continue;
    const date = normDate(dm[1]!);
    if (!date || !isPlausibleDate(date)) continue;

    const tokens = moneyTokens(line);
    if (!tokens.length) continue;

    let amountToken: MoneyToken | null = null;
    let balanceToken: MoneyToken | null = null;
    let balanceDirection: Direction | null = null;

    // Tabelas com colunas separadas são soberanas: a posição da célula define
    // direção e impede que crédito/débito/saldo sejam confundidos entre si.
    if (row.schema && /[|;\t]/.test(line)) {
      const cells = line.split(/\s*[|;\t]\s*/);
      const pickCell = (index: number) => index >= 0 ? moneyTokens(cells[index] ?? "")[0] ?? null : null;
      const creditToken = pickCell(row.schema.credit);
      const debitToken = pickCell(row.schema.debit);
      balanceToken = pickCell(row.schema.balance);
      if (creditToken && !debitToken) { amountToken = creditToken; balanceDirection = "credit"; }
      if (debitToken && !creditToken) { amountToken = debitToken; balanceDirection = "debit"; }
      if (balanceToken) running = balanceToken.value;
    }

    // Coluna de saldo acumulado: o último valor fecha a conta com o valor da transação.
    if (!amountToken && tokens.length >= 2 && running !== null) {
      const last = tokens[tokens.length - 1]!;
      const balCents = toCents(last.value);
      const runCents = toCents(running);
      for (let i = tokens.length - 2; i >= 0; i--) {
        const cand = Math.abs(toCents(tokens[i]!.value));
        if (Math.abs(runCents + cand - balCents) <= 2) {
          amountToken = tokens[i]!; balanceToken = last; balanceDirection = "credit"; break;
        }
        if (Math.abs(runCents - cand - balCents) <= 2) {
          amountToken = tokens[i]!; balanceToken = last; balanceDirection = "debit"; break;
        }
      }
      if (balanceToken) running = last.value;
    }

    if (!amountToken) amountToken = tokens.length >= 2 ? tokens[tokens.length - 2]! : tokens[0]!;

    const signed = amountToken.value;
    if (!isValidAmount(signed)) continue;

    let descRaw = stripHeaderContamination(line).replace(dm[0]!, " ").replace(amountToken.raw, " ");
    if (balanceToken) descRaw = descRaw.replace(balanceToken.raw, " ");
    const description = stripTrailingMeta(tidyDescription(descRaw));
    if (!isMeaningfulDescription(description)) continue;

    const explicitDirection = amountToken.explicitDirection;
    const cls = classifyTransaction(description, signed, line, balanceDirection ?? explicitDirection);
    const semantic = parseSemanticParts(description, { flow_type: cls.flow_type, method: cls.method });
    const cents = Math.abs(toCents(signed));
    const tx: FinancialTransaction = {
      id: uid(line, idx++),
      date,
      description,
      amount: fromCents(cents),
      amount_cents: cents,
      direction: cls.direction,
      flow_type: cls.flow_type,
      affects_result: cls.affects_result,
      category: semantic.category,
      merchant: semantic.merchant,
      raw_description: description,
      method: cls.method,
      source_document_id: opts.documentId ?? null,
      source_page: row.page,
      source_text: stripHeaderContamination(line).slice(0, 240),
      confidence: balanceDirection ? 0.97 : explicitDirection ? 0.96 : tokens.length >= 2 ? 0.72 : cls.direction === "UNKNOWN" ? 0.6 : 0.9,
    };
    if (validateTransaction(tx)) out.push(tx);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function auditExtractionCompleteness(pages: ExtractedPage[], transactions: FinancialTransaction[]): ExtractionCompleteness {
  const rows = buildRows(pages);
  const parsed = new Set(transactions.map((t) => `${t.source_page}|${t.source_text ?? ""}`));
  const unparsed_rows = rows.flatMap((row) => {
    if (!DATE_RE.test(row.text)) return [];
    const source = `${row.page}|${stripHeaderContamination(row.text).slice(0, 240)}`;
    if (parsed.has(source)) return [];
    return [{ page: row.page, text: stripHeaderContamination(row.text).slice(0, 240), reason: moneyTokens(row.text).length ? "ROW_NOT_NORMALIZED" : "VALUE_NOT_FOUND" }];
  });
  return { candidate_rows: rows.length, parsed_rows: transactions.length, unparsed_rows };
}

export function extractStatementInfo(fullText: string, txs: FinancialTransaction[]): StatementInfo {
  const low = fullText.toLowerCase();
  const institution = INSTITUTIONS.find((b) => low.includes(b)) ?? null;

  const opening = findOpeningBalance(fullText);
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
    const m = l.match(MONEY);
    if (m) {
      const v = normValue(m[0]!);
      if (v !== null) return v;
    }
  }
  return null;
}

export function calculateFinancialMetrics(txs: FinancialTransaction[]) {
  const sum = (list: FinancialTransaction[]) => list.reduce((s, t) => s + t.amount_cents, 0);
  const credits = txs.filter((t) => t.direction === "credit");
  const debits = txs.filter((t) => t.direction === "debit");
  const unknown = txs.filter((t) => t.direction === "UNKNOWN");

  const transfersIn = credits.filter((t) => t.flow_type === "INTERNAL_TRANSFER");
  const transfersOut = debits.filter((t) => t.flow_type === "INTERNAL_TRANSFER");
  const realCredits = credits.filter((t) => t.flow_type !== "INTERNAL_TRANSFER");
  const realDebits = debits.filter((t) => t.flow_type !== "INTERNAL_TRANSFER");
  const refunds = credits.filter((t) => t.flow_type === "REFUND");
  const fees = debits.filter((t) => t.flow_type === "FEE");

  const incomeCents = sum(realCredits);
  const expenseCents = sum(realDebits);
  const grossInCents = sum(credits);
  const grossOutCents = sum(debits);

  const category_totals: Record<string, number> = {};
  for (const t of realDebits) {
    category_totals[t.category] = fromCents(toCents(category_totals[t.category] ?? 0) + t.amount_cents);
  }

  return {
    total_income: fromCents(incomeCents),
    total_expenses: fromCents(expenseCents),
    net_result: fromCents(incomeCents - expenseCents),
    gross_inflow: fromCents(grossInCents),
    gross_outflow: fromCents(grossOutCents),
    transfers_in: fromCents(sum(transfersIn)),
    transfers_out: fromCents(sum(transfersOut)),
    total_refunds: fromCents(sum(refunds)),
    total_fees: fromCents(sum(fees)),
    transaction_count: txs.length,
    unknown_direction_count: unknown.length,
    internal_transfer_count: transfersIn.length + transfersOut.length,
    average_transaction: txs.length ? fromCents(Math.round(sum(txs) / txs.length)) : 0,
    category_totals,
  };
}

export function reconcileStatement(
  statement: StatementInfo,
  metrics: { total_income: number; total_expenses: number; gross_inflow?: number; gross_outflow?: number },
) {
  if (statement.opening_balance === null || statement.closing_balance === null) {
    return { reconciled: false, reason: "INSUFFICIENT_DATA" as const, difference: null as number | null };
  }
  // Reconciliação usa movimentação BRUTA (inclui transferências internas).
  const inflow = metrics.gross_inflow ?? metrics.total_income;
  const outflow = metrics.gross_outflow ?? metrics.total_expenses;
  const expected = toCents(statement.opening_balance) + toCents(inflow) - toCents(outflow);
  const difference = fromCents(toCents(statement.closing_balance) - expected);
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
  const transfers = txs.filter((t) => t.flow_type === "INTERNAL_TRANSFER").length;
  if (transfers) anomalies.push({ type: "INTERNAL_TRANSFER", message: `${transfers} movimentações entre contas próprias — não contabilizadas como receita/despesa.` });
  return anomalies;
}

export function buildFinancialContext(result: FinancialExtractionResult) {
  const metrics = calculateFinancialMetrics(result.transactions);
  const reconciliation = reconcileStatement(result.statement, metrics);
  const anomalies = detectFinancialAnomalies(result.transactions);
  return { statement: result.statement, metrics, reconciliation, anomalies, warnings: result.warnings };
}
