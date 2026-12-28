/**
 * NEXORA — DOCUMENT INTEGRITY STATE MACHINE + ANALYSIS GATE
 *
 * REGRA SOBERANA:
 *   "A NEXORA NUNCA PODE APRESENTAR UMA ANÁLISE COMO COMPLETA SE NÃO TIVER
 *    CONSEGUIDO LER E VALIDAR O DOCUMENTO INTEIRO."
 *
 * Fluxo obrigatório:
 *   Document Reader -> Integrity Validator -> Analysis Gate -> Financial Brain
 *
 * Um WARNING não crítico nunca pode virar "análise concluída"; uma falha
 * crítica de integridade sempre bloqueia a análise.
 */
import type { FinancialTransaction } from "./financial-brain.server";
import type { DocumentReadReport, LiteralTerminology } from "./financial-document-read.server";
import type { IngestionResult } from "./financial-ingestion.server";
import { hasVerifiableProvenance, type CanonicalTransaction } from "./financial-canonical-model";

export type DocumentReadState =
  | "DOCUMENT_RECEIVED"
  | "DOCUMENT_READING"
  | "DOCUMENT_COMPLETE_READ"
  | "DOCUMENT_INCOMPLETE"
  | "DOCUMENT_UNREADABLE"
  | "DOCUMENT_OCR_REQUIRED"
  | "DOCUMENT_LOW_CONFIDENCE"
  | "DOCUMENT_ANALYSIS_BLOCKED"
  | "DOCUMENT_ANALYZING"
  | "DOCUMENT_COMPLETED";

export type IntegritySeverity = "CRITICAL" | "WARNING";

export type IntegrityFinding = {
  code: string;
  severity: IntegritySeverity;
  message: string;
};

export type GateStatus = "PASS" | "FAIL" | "INSUFFICIENT_DATA";

export type DocumentIntegrityReport = {
  state: DocumentReadState;
  document_read_status: DocumentReadState;
  complete_read: boolean;
  provenance_status: GateStatus;
  reconciliation_status: GateStatus;
  layout_confidence: number;
  confidence: number;
  critical_errors: number;
  findings: IntegrityFinding[];
  total_pages: number;
  processed_pages: number;
  unreadable_pages: number[];
  pages_without_text: number[];
  extracted_transactions: number;
  completion_timestamp: string;
};

export type AnalysisGateResult = {
  allowed: boolean;
  state: DocumentReadState;
  reason: string;
  message: string;
  integrity: DocumentIntegrityReport;
};

const BLOCKED_MESSAGE =
  "Não foi possível concluir a leitura de todas as páginas deste documento. A análise foi bloqueada para evitar resultados incompletos.";

const OCR_MESSAGE =
  "Este documento não possui camada de texto legível. A análise foi bloqueada porque nenhum provedor de OCR está disponível.";

const RECONCILIATION_MESSAGE =
  "Os valores deste documento não fecham com os totais declarados. A análise foi bloqueada para não apresentar números que não podem ser comprovados.";

const PROVENANCE_MESSAGE =
  "Algumas transações não puderam ser rastreadas até o documento original. A análise foi bloqueada por falta de evidência verificável.";

/** Mapeia o status de ingestão para o estado inicial de leitura. */
export function stateFromIngestion(status: IngestionResult["status"]): DocumentReadState {
  switch (status) {
    case "EXTRACTED":
      return "DOCUMENT_COMPLETE_READ";
    case "DOCUMENT_INCOMPLETE":
      return "DOCUMENT_INCOMPLETE";
    case "OCR_REQUIRED":
      return "DOCUMENT_OCR_REQUIRED";
    case "INVALID_FILE":
    case "UNSUPPORTED_FORMAT":
    case "FAILED":
      return "DOCUMENT_UNREADABLE";
    case "NO_VERIFIABLE_DATA":
      return "DOCUMENT_INCOMPLETE";
    default:
      return "DOCUMENT_READING";
  }
}

/**
 * Reconciliação dos totalizadores DECLARADOS pelo próprio documento.
 * Salário - Gastos = Saldo restante · Créditos - Débitos = Saldo.
 * Nunca "ajusta" números para fechar: divergência inexplicável bloqueia.
 */
export function reconcileDeclaredTotals(declared: LiteralTerminology): {
  status: GateStatus;
  difference_cents: number | null;
} {
  const income = declared.income?.value_cents ?? null;
  const expense = declared.expense?.value_cents ?? null;
  const balance = declared.balance?.value_cents ?? null;
  if (income === null || expense === null || balance === null) return { status: "INSUFFICIENT_DATA", difference_cents: null };
  const diff = income - expense - balance;
  // Tolerância de 2 centavos para arredondamento do próprio documento.
  return { status: Math.abs(diff) <= 2 ? "PASS" : "FAIL", difference_cents: diff };
}

export function validateProvenance(
  transactions: (FinancialTransaction | CanonicalTransaction)[],
): { status: GateStatus; missing: number } {
  if (!transactions.length) return { status: "INSUFFICIENT_DATA", missing: 0 };
  let missing = 0;
  for (const t of transactions) {
    const ok = "provenance" in t
      ? hasVerifiableProvenance(t)
      : t.source_page !== null && !!t.source_text && t.source_text.trim().length > 2;
    if (!ok) missing++;
  }
  return { status: missing === 0 ? "PASS" : "FAIL", missing };
}

/**
 * INTEGRITY VALIDATOR — decide o estado real da leitura.
 * Um documento só chega a DOCUMENT_COMPLETE_READ quando todos os critérios
 * obrigatórios são satisfeitos.
 */
export function validateDocumentIntegrity(args: {
  ingestion: Pick<IngestionResult, "status" | "pageCount" | "pages" | "pagesWithoutText" | "warnings" | "format">;
  transactions: (FinancialTransaction | CanonicalTransaction)[];
  readReport: DocumentReadReport | null;
  reconciliationReason: string;
  declaredTotals?: LiteralTerminology | null;
  layoutConfidence?: number;
  ocrAvailable?: boolean;
}): DocumentIntegrityReport {
  const findings: IntegrityFinding[] = [];
  const push = (code: string, severity: IntegritySeverity, message: string) => findings.push({ code, severity, message });

  const totalPages = Math.max(args.ingestion.pageCount, args.ingestion.pages.length);
  const pagesWithoutText = args.ingestion.pagesWithoutText ?? [];
  const processedPages = args.ingestion.pages.length;

  let state = stateFromIngestion(args.ingestion.status);

  if (state === "DOCUMENT_UNREADABLE") push("DOCUMENT_UNREADABLE", "CRITICAL", "Documento não pôde ser lido.");
  if (state === "DOCUMENT_OCR_REQUIRED") {
    if (args.ocrAvailable) push("OCR_PENDING", "WARNING", "OCR necessário e disponível.");
    else push("OCR_REQUIRED", "CRITICAL", OCR_MESSAGE);
  }
  if (pagesWithoutText.length) {
    push("PAGES_WITHOUT_TEXT_LAYER", "CRITICAL", `Páginas sem camada de texto: ${pagesWithoutText.join(", ")}.`);
  }
  if (processedPages < totalPages) {
    push("PAGES_NOT_PROCESSED", "CRITICAL", `${totalPages - processedPages} página(s) não foram processadas.`);
  }

  const report = args.readReport;
  if (report) {
    if (report.unparsed_rows.length) {
      // Linha com data + valor pode conter transação: falha crítica.
      const risky = report.unparsed_rows.filter((r) => r.reason !== "DECORATIVE");
      if (risky.length) push("UNPARSED_FINANCIAL_ROWS", "CRITICAL", `${risky.length} linha(s) financeira(s) não interpretada(s).`);
      else push("UNPARSED_DECORATIVE_ROWS", "WARNING", "Linhas decorativas ignoradas.");
    }
    if (!report.period_identified) push("PERIOD_NOT_IDENTIFIED", "WARNING", "Período não identificado no documento.");
  }

  if (!args.transactions.length) push("NO_TRANSACTIONS_EXTRACTED", "CRITICAL", "Nenhuma transação verificável foi extraída.");

  const provenance = validateProvenance(args.transactions);
  if (provenance.status === "FAIL") push("PROVENANCE_INCOMPLETE", "CRITICAL", `${provenance.missing} transação(ões) sem proveniência verificável.`);

  const declared = args.declaredTotals ? reconcileDeclaredTotals(args.declaredTotals) : { status: "INSUFFICIENT_DATA" as GateStatus, difference_cents: null };
  if (declared.status === "FAIL") {
    push("DECLARED_TOTALS_MISMATCH", "CRITICAL", `Divergência de ${((declared.difference_cents ?? 0) / 100).toFixed(2)} entre os totais declarados pelo documento.`);
  }

  let reconciliation: GateStatus = "INSUFFICIENT_DATA";
  if (args.reconciliationReason === "OK") reconciliation = "PASS";
  else if (args.reconciliationReason === "RECONCILIATION_WARNING") reconciliation = "FAIL";
  if (declared.status === "PASS" && reconciliation === "INSUFFICIENT_DATA") reconciliation = "PASS";
  if (declared.status === "FAIL") reconciliation = "FAIL";
  if (reconciliation === "FAIL") push("RECONCILIATION_FAILED", "CRITICAL", RECONCILIATION_MESSAGE);

  const layoutConfidence = args.layoutConfidence ?? (report && report.candidate_rows > 0
    ? Math.max(0, Math.min(1, 1 - report.unparsed_rows.length / report.candidate_rows))
    : 1);
  if (layoutConfidence < 0.75) push("LOW_LAYOUT_CONFIDENCE", "CRITICAL", "A reconstrução de linhas do documento ficou abaixo do limite de confiança.");

  const criticals = findings.filter((f) => f.severity === "CRITICAL");
  const warnings = findings.filter((f) => f.severity === "WARNING");

  if (criticals.length) {
    if (state === "DOCUMENT_COMPLETE_READ") state = "DOCUMENT_INCOMPLETE";
    if (criticals.some((c) => c.code === "LOW_LAYOUT_CONFIDENCE") && state === "DOCUMENT_INCOMPLETE") state = "DOCUMENT_LOW_CONFIDENCE";
  }

  const confidence = Math.max(
    0,
    Math.min(1, layoutConfidence - criticals.length * 0.2 - warnings.length * 0.03),
  );

  return {
    state,
    document_read_status: state,
    complete_read: state === "DOCUMENT_COMPLETE_READ" && criticals.length === 0,
    provenance_status: provenance.status,
    reconciliation_status: reconciliation,
    layout_confidence: Math.round(layoutConfidence * 100) / 100,
    confidence: Math.round(confidence * 100) / 100,
    critical_errors: criticals.length,
    findings,
    total_pages: totalPages,
    processed_pages: processedPages,
    unreadable_pages: pagesWithoutText,
    pages_without_text: pagesWithoutText,
    extracted_transactions: args.transactions.length,
    completion_timestamp: new Date().toISOString(),
  };
}

/**
 * ANALYSIS GATE — o Financial Brain só executa com integridade comprovada.
 * Falha aqui NUNCA produz análise parcial silenciosa.
 */
export function analysisGate(integrity: DocumentIntegrityReport): AnalysisGateResult {
  const first = integrity.findings.find((f) => f.severity === "CRITICAL");
  const blocked =
    !integrity.complete_read ||
    integrity.critical_errors > 0 ||
    integrity.provenance_status === "FAIL" ||
    integrity.reconciliation_status === "FAIL";

  if (!blocked) {
    return {
      allowed: true,
      state: "DOCUMENT_COMPLETE_READ",
      reason: "DOCUMENT_COMPLETE_READ",
      message: "Leitura integral do documento validada.",
      integrity,
    };
  }

  const message =
    first?.code === "OCR_REQUIRED"
      ? OCR_MESSAGE
      : first?.code === "RECONCILIATION_FAILED" || first?.code === "DECLARED_TOTALS_MISMATCH"
        ? RECONCILIATION_MESSAGE
        : first?.code === "PROVENANCE_INCOMPLETE"
          ? PROVENANCE_MESSAGE
          : BLOCKED_MESSAGE;

  return {
    allowed: false,
    state: "DOCUMENT_ANALYSIS_BLOCKED",
    reason: first?.code ?? "DOCUMENT_INCOMPLETE",
    message,
    integrity: { ...integrity, state: "DOCUMENT_ANALYSIS_BLOCKED", document_read_status: integrity.state },
  };
}

export const DOCUMENT_STATE_MESSAGES: Record<string, string> = {
  DOCUMENT_ANALYSIS_BLOCKED: BLOCKED_MESSAGE,
  DOCUMENT_INCOMPLETE: BLOCKED_MESSAGE,
  DOCUMENT_OCR_REQUIRED: OCR_MESSAGE,
  OCR_REQUIRED: OCR_MESSAGE,
  DOCUMENT_LOW_CONFIDENCE: BLOCKED_MESSAGE,
  DOCUMENT_UNREADABLE: "Não foi possível ler este arquivo. Envie um extrato em PDF com texto, OFX, XLSX ou CSV.",
};
