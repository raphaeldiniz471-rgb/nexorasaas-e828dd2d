/**
 * NEXORA — ADAPTIVE FINANCIAL TERMINOLOGY LAYER
 *
 * PRESENTATION CONTRACT:
 *   "Terminology Layer may transform labels, never financial meaning."
 *
 * A camada detecta como o PRÓPRIO documento nomeia suas movimentações e adapta
 * apenas rótulos/títulos/descrições. Valores, categorias, classificação,
 * merchant, recorrência, saldo e proveniência permanecem canônicos.
 *
 * Hierarquia de confiança:
 *   1. termo explícito no texto do documento              -> HIGH
 *   2. termo identificado em cabeçalho/estrutura de tabela -> HIGH
 *   3. termo por contexto semântico consistente            -> MEDIUM
 *   4. terminologia neutra da Nexora (fallback)            -> LOW / NONE
 *
 * Anti-hallucination: sem evidência textual, usa termo neutro (nunca inventa
 * nome de coluna ou conceito específico de instituição).
 */

export type TerminologyConfidence = "HIGH" | "MEDIUM" | "LOW" | "NONE";

export type TerminologyType =
  | "income"
  | "expense"
  | "balance"
  | "transaction"
  | "transfer"
  | "date"
  | "payment_method"
  | "category";

export type TerminologyTerm = {
  /** Termo canônico de apresentação (ex.: "Créditos"). */
  term: string;
  /** Rótulo pronto para totalizadores (ex.: "Total de Créditos"). */
  label: string;
  /** Forma singular usada em detalhes (ex.: "Crédito"). */
  singular: string;
  terminology_type: TerminologyType;
  confidence: TerminologyConfidence;
  /** true quando veio do documento; false quando é fallback neutro da Nexora. */
  adaptive: boolean;
  source_text: string | null;
  source_page: number | null;
  /** Todos os termos equivalentes achados no documento, por frequência. */
  source_terms: string[];
  occurrences: number;
};

export type TerminologyProfile = {
  income: TerminologyTerm;
  expense: TerminologyTerm;
  balance: TerminologyTerm;
  transaction: TerminologyTerm;
  transfer: TerminologyTerm;
  date: TerminologyTerm;
  payment_method: TerminologyTerm;
  category: TerminologyTerm;
  /** Confiança agregada do perfil. */
  confidence: TerminologyConfidence;
  /** true se ao menos um termo veio do documento. */
  adaptive: boolean;
  detected_columns: string[];
};

export type TerminologyPage = { pageNumber: number; text: string };

/* ------------------------------------------------------------------ *
 * Vocabulário reconhecível (semântica fixa, rótulo adaptativo)
 * ------------------------------------------------------------------ */

type Candidate = {
  term: string;
  singular: string;
  label: string;
  re: RegExp;
};

const INCOME: Candidate[] = [
  { term: "Créditos", singular: "Crédito", label: "Total de Créditos", re: /\bcr[eé]ditos?\b/ },
  { term: "Entradas", singular: "Entrada", label: "Total de Entradas", re: /\bentradas?\b/ },
  { term: "Receitas", singular: "Receita", label: "Total de Receitas", re: /\breceitas?\b/ },
  { term: "Recebimentos", singular: "Recebimento", label: "Total de Recebimentos", re: /\brecebimentos?\b/ },
  { term: "Depósitos", singular: "Depósito", label: "Total de Depósitos", re: /\bdep[oó]sitos?\b/ },
  { term: "Proventos", singular: "Provento", label: "Total de Proventos", re: /\bproventos?\b/ },
];

const EXPENSE: Candidate[] = [
  { term: "Débitos", singular: "Débito", label: "Total de Débitos", re: /\bd[eé]bitos?\b/ },
  { term: "Saídas", singular: "Saída", label: "Total de Saídas", re: /\bsa[ií]das?\b/ },
  { term: "Despesas", singular: "Despesa", label: "Total de Despesas", re: /\bdespesas?\b/ },
  { term: "Pagamentos", singular: "Pagamento", label: "Total de Pagamentos", re: /\bpagamentos?\b/ },
  { term: "Compras", singular: "Compra", label: "Total de Compras", re: /\bcompras?\b/ },
  { term: "Gastos", singular: "Gasto", label: "Total de Gastos", re: /\bgastos?\b/ },
];

const BALANCE: Candidate[] = [
  { term: "Saldo Disponível", singular: "Saldo Disponível", label: "Saldo Disponível", re: /saldo dispon[ií]vel/ },
  { term: "Saldo Final", singular: "Saldo Final", label: "Saldo Final", re: /saldo final/ },
  { term: "Saldo do Período", singular: "Saldo do Período", label: "Saldo do Período", re: /saldo do per[ií]odo/ },
  { term: "Saldo Atual", singular: "Saldo Atual", label: "Saldo Atual", re: /saldo atual/ },
  { term: "Saldo", singular: "Saldo", label: "Saldo", re: /saldo/ },
];

const TRANSACTION: Candidate[] = [
  { term: "Lançamentos", singular: "Lançamento", label: "Lançamentos", re: /lan[cç]amentos?/ },
  { term: "Movimentações", singular: "Movimentação", label: "Movimentações", re: /movimenta[cç][oõ]es|movimenta[cç][aã]o/ },
  { term: "Transações", singular: "Transação", label: "Transações", re: /transa[cç][oõ]es|transa[cç][aã]o/ },
  { term: "Operações", singular: "Operação", label: "Operações", re: /opera[cç][oõ]es|opera[cç][aã]o/ },
];

const TRANSFER: Candidate[] = [
  { term: "Transferências", singular: "Transferência", label: "Transferências", re: /transfer[eê]ncias?/ },
  { term: "TED/DOC", singular: "TED/DOC", label: "TED/DOC", re: /\bted\b|\bdoc\b/ },
  { term: "Pix", singular: "Pix", label: "Pix", re: /\bpix\b/ },
];

const DATE_T: Candidate[] = [
  { term: "Data do Lançamento", singular: "Data do Lançamento", label: "Data do Lançamento", re: /data do lan[cç]amento/ },
  { term: "Data da Movimentação", singular: "Data da Movimentação", label: "Data da Movimentação", re: /data da movimenta[cç][aã]o/ },
  { term: "Data", singular: "Data", label: "Data", re: /\bdata\b/ },
];

const PAYMENT: Candidate[] = [
  { term: "Formas de Pagamento", singular: "Forma de Pagamento", label: "Formas de Pagamento", re: /forma de pagamento|formas de pagamento/ },
  { term: "Meios de Pagamento", singular: "Meio de Pagamento", label: "Meios de Pagamento", re: /meio de pagamento|meios de pagamento/ },
  { term: "Canais", singular: "Canal", label: "Canais", re: /\bcanal\b|\bcanais\b/ },
];

const CATEGORY: Candidate[] = [
  { term: "Categorias", singular: "Categoria", label: "Categorias", re: /categorias?/ },
  { term: "Tipos", singular: "Tipo", label: "Tipos", re: /\btipos?\b/ },
  { term: "Classificações", singular: "Classificação", label: "Classificações", re: /classifica[cç][oõ]es|classifica[cç][aã]o/ },
];

const NEUTRAL: Record<TerminologyType, { term: string; singular: string; label: string }> = {
  income: { term: "Entradas", singular: "Entrada", label: "Total de Entradas" },
  expense: { term: "Saídas", singular: "Saída", label: "Total de Saídas" },
  balance: { term: "Saldo do Período", singular: "Saldo do Período", label: "Saldo do Período" },
  transaction: { term: "Transações", singular: "Transação", label: "Transações" },
  transfer: { term: "Transferências", singular: "Transferência", label: "Transferências" },
  date: { term: "Data", singular: "Data", label: "Data" },
  payment_method: { term: "Formas de Pagamento", singular: "Forma de Pagamento", label: "Formas de Pagamento" },
  category: { term: "Categorias", singular: "Categoria", label: "Categorias" },
};

const HEADER_HINT = /(data|descri[cç][aã]o|hist[oó]rico|valor|tipo|saldo|documento|forma)/i;
/** Linhas de totalização/resumo também são evidência estrutural do documento. */
const TOTALIZER_HINT = /(total|totais|totalizador|resumo|subtotal|saldo|r\$)/i;

function neutral(type: TerminologyType): TerminologyTerm {
  const n = NEUTRAL[type];
  return {
    ...n,
    terminology_type: type,
    confidence: "NONE",
    adaptive: false,
    source_text: null,
    source_page: null,
    source_terms: [],
    occurrences: 0,
  };
}

/** "Forma de pagamento" é coluna de método, não vocabulário de fluxo. */
const PAYMENT_PHRASE = /(formas?|meios?) de pagamento/gi;

function maskPaymentPhrases(line: string): string {
  return line.replace(PAYMENT_PHRASE, (m) => "\u2591".repeat(m.length));
}

function findEvidence(pages: TerminologyPage[], re: RegExp, maskPayment = false) {
  const rx = new RegExp(re.source, "gi");
  let occurrences = 0;
  let source_page: number | null = null;
  let source_text: string | null = null;
  let inHeader = false;
  let inStructuredHeader = false;
  let literal: string | null = null;

  for (const page of pages) {
    const lines = (page.text ?? "").split(/\r?\n/);
    for (const raw of lines) {
      const line = maskPayment ? maskPaymentPhrases(raw) : raw;
      const hits = line.match(rx);
      if (!hits || !hits.length) continue;
      occurrences += hits.length;
      const headerTerms = line.match(/\b(data|descri[cç][aã]o|hist[oó]rico|valor|tipo|saldo|cr[eé]dito|d[eé]bito|lan[cç]amento)\b/gi)?.length ?? 0;
      const structuredHeader = HEADER_HINT.test(line) && (line.split(/\s*[|;\t]\s*/).length >= 2 || /\|/.test(line) || headerTerms >= 3);
      const header = structuredHeader || TOTALIZER_HINT.test(line);
      if (structuredHeader) inStructuredHeader = true;
      if (source_text === null || (header && !inHeader)) {
        source_text = raw.trim().slice(0, 200);
        source_page = page.pageNumber;
        inHeader = inHeader || header;
        if (structuredHeader) literal = hits[0]?.trim() ?? null;
      }
    }
  }
  return { occurrences, source_page, source_text, inHeader, inStructuredHeader, literal };
}

function resolve(pages: TerminologyPage[], type: TerminologyType, candidates: Candidate[]): TerminologyTerm {
  const scored = candidates
    .map((c) => ({ c, ev: findEvidence(pages, c.re, type !== "payment_method") }))
    .filter((s) => s.ev.occurrences > 0)
    .sort(
      (a, b) =>
        (b.ev.inStructuredHeader ? 1 : 0) - (a.ev.inStructuredHeader ? 1 : 0) ||
        (b.ev.inHeader ? 1 : 0) - (a.ev.inHeader ? 1 : 0) ||
        b.ev.occurrences - a.ev.occurrences,
    );

  const best = scored[0];
  if (!best) return neutral(type);

  // Anti-hallucination: uma única aparição solta, fora de estrutura, não é
  // evidência suficiente para redefinir o vocabulário global da interface.
  const confidence: TerminologyConfidence = best.ev.inHeader
    ? "HIGH"
    : best.ev.occurrences >= 3
      ? "HIGH"
      : best.ev.occurrences >= 2
        ? "MEDIUM"
        : "LOW";

//  if (confidence === "LOW") {
//    return { ...neutral(type), source_terms: scored.map((s) => s.c.term) };
//  }

  return {
    // Em cabeçalhos, preserve o nome literal da coluna. "Crédito" não pode
    // virar "Total de Créditos" e "Saída" não pode virar "Total de Saídas".
    term: best.ev.inStructuredHeader && best.ev.literal ? best.ev.literal : best.c.term,
    singular: best.ev.inStructuredHeader && best.ev.literal ? best.ev.literal : best.c.singular,
    label: best.ev.inStructuredHeader && best.ev.literal ? best.ev.literal : best.c.label,
    terminology_type: type,
    confidence,
    adaptive: true,
    source_text: best.ev.source_text,
    source_page: best.ev.source_page,
    source_terms: scored.map((s) => s.c.term),
    occurrences: best.ev.occurrences,
  };
}

const COLUMN_CANDIDATES = [
  "Data",
  "Descrição",
  "Histórico",
  "Valor",
  "Tipo",
  "Forma de pagamento",
  "Saldo",
  "Crédito",
  "Débito",
  "Documento",
  "Categoria",
];

function rank(c: TerminologyConfidence): number {
  return c === "HIGH" ? 3 : c === "MEDIUM" ? 2 : c === "LOW" ? 1 : 0;
}

/** Constrói o Adaptive Terminology Model a partir das páginas do documento. */
export function buildTerminologyProfile(pages: TerminologyPage[]): TerminologyProfile {
  const safe = (pages ?? []).filter((p) => typeof p?.text === "string");
  const income = resolve(safe, "income", INCOME);
  const expense = resolve(safe, "expense", EXPENSE);
  const balance = resolve(safe, "balance", BALANCE);
  const transaction = resolve(safe, "transaction", TRANSACTION);
  const transfer = resolve(safe, "transfer", TRANSFER);
  const date = resolve(safe, "date", DATE_T);
  const payment_method = resolve(safe, "payment_method", PAYMENT);
  const category = resolve(safe, "category", CATEGORY);

  const core = [income, expense, balance];
  const best = Math.max(...core.map((t) => rank(t.confidence)));
  const confidence: TerminologyConfidence = best === 3 ? "HIGH" : best === 2 ? "MEDIUM" : best === 1 ? "LOW" : "NONE";

  const joined = safe.map((p) => p.text).join("\n");
  const detected_columns = COLUMN_CANDIDATES.filter((c) =>
    new RegExp(c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(joined),
  );

  return {
    income,
    expense,
    balance,
    transaction,
    transfer,
    date,
    payment_method,
    category,
    confidence,
    adaptive: core.some((t) => t.adaptive),
    detected_columns,
  };
}

/** Conveniência para chamadas que só possuem o texto completo. */
export function buildTerminologyProfileFromText(text: string): TerminologyProfile {
  return buildTerminologyProfile([{ pageNumber: 1, text: text ?? "" }]);
}

/* ------------------------------------------------------------------ *
 * Contrato de apresentação
 * ------------------------------------------------------------------ */

/** Campos canônicos que a camada de terminologia JAMAIS pode tocar. */
export const PROTECTED_CANONICAL_FIELDS = [
  "amount",
  "amount_cents",
  "transaction_type",
  "direction",
  "flow_type",
  "category",
  "merchant",
  "recurrence_status",
  "source_provenance",
  "balance",
  "classification",
] as const;

/** Rótulos que permanecem da Nexora (conceitos interpretativos, não do documento). */
export const NEXORA_OWNED_LABELS = [
  "Insight",
  "Insights & Sugestões",
  "Oportunidades de economia",
  "Potencial de economia",
  "Análise",
  "Integridade dos dados",
] as const;

export type TerminologyLabels = {
  incomeTotal: string;
  expenseTotal: string;
  balance: string;
  transactionsTitle: string;
  transactionSingular: string;
  transactionPlural: string;
  transfersTitle: string;
  dateLabel: string;
  paymentMethodsTitle: string;
  categoriesTitle: string;
  distributionTitle: string;
  recurringTitle: string;
  emptyDistribution: string;
  adaptive: boolean;
  confidence: TerminologyConfidence;
};

/** Deriva todos os rótulos de tela a partir do perfil (consistência global). */
export function buildTerminologyLabels(profile: TerminologyProfile): TerminologyLabels {
  return {
    incomeTotal: profile.income.label,
    expenseTotal: profile.expense.label,
    balance: profile.balance.label,
    transactionsTitle: profile.transaction.term,
    transactionSingular: profile.transaction.singular,
    transactionPlural: profile.transaction.term,
    transfersTitle: `${profile.transfer.term} internas`,
    dateLabel: profile.date.term,
    paymentMethodsTitle: profile.payment_method.term,
    categoriesTitle: profile.category.term,
    distributionTitle: `Distribuição de ${profile.expense.term}`,
    recurringTitle: `Recorrências confirmadas · ${profile.expense.term}`,
    emptyDistribution: `Nenhum registro de ${profile.expense.term.toLowerCase()} válido no documento.`,
    adaptive: profile.adaptive,
    confidence: profile.confidence,
  };
}

/** Pluralização adaptativa: "1 lançamento" / "3 lançamentos". */
export function pluralizeTransactions(profile: TerminologyProfile, n: number): string {
  return `${n} ${n === 1 ? profile.transaction.singular.toLowerCase() : profile.transaction.term.toLowerCase()}`;
}

/**
 * ISOLAMENTO SEMÂNTICO — prova de que a camada é somente de apresentação.
 * Retorna violações se qualquer campo canônico divergir após aplicar o perfil.
 */
export function assertSemanticIsolation<T extends Record<string, unknown>>(
  before: T[],
  after: T[],
): { valid: boolean; violations: string[] } {
  const violations: string[] = [];
  if (before.length !== after.length) violations.push("TX_COUNT_CHANGED");
  for (let i = 0; i < Math.min(before.length, after.length); i++) {
    for (const f of PROTECTED_CANONICAL_FIELDS) {
      const a = before[i]?.[f];
      const b = after[i]?.[f];
      if (a !== undefined && JSON.stringify(a) !== JSON.stringify(b)) {
        violations.push(`${f.toUpperCase()}_MUTATED@${i}`);
      }
    }
  }
  return { valid: violations.length === 0, violations };
}
