/**
 * NEXORA — CANONICAL FINANCIAL MODEL
 *
 * Todas as fontes (PDF, OFX, XLSX, CSV/TSV/TXT) convergem para o MESMO
 * modelo canônico antes de qualquer inteligência. Assim Semantic Integrity,
 * Adaptive Intelligence, Terminology Layer, Opportunity Engine e Financial
 * Brain permanecem compartilhados e inalterados.
 *
 * Este módulo não faz cálculo financeiro: apenas define o contrato e a
 * proveniência obrigatória de cada registro.
 */

export type CanonicalDirection = "credit" | "debit" | "UNKNOWN";

export type CanonicalProvenance = {
  document_id: string | null;
  page_number: number | null;
  source_text: string | null;
  source_line: number | null;
  source_position: string | null;
  extracted_value: string | null;
  normalized_value: number | null;
};

export type CanonicalTransaction = {
  date: string;
  description: string;
  amount_cents: number;
  direction: CanonicalDirection;
  transaction_type: string | null;
  category: string | null;
  merchant: string | null;
  payment_method: string | null;
  recurrence: string | null;
  classification: string | null;
  provenance: CanonicalProvenance;
  confidence: number;
};

export type CanonicalSource = "PDF" | "OFX" | "XLSX" | "CSV" | "TSV" | "TXT";

export type CanonicalExtraction = {
  source: CanonicalSource;
  transactions: CanonicalTransaction[];
  /** Linhas com aparência financeira que o parser não conseguiu interpretar. */
  unparsed_rows: { page: number; text: string; reason: string }[];
  /** 0..1 — confiança na reconstrução espacial/estrutural das linhas. */
  layout_confidence: number;
  declared_totals: { income_cents: number | null; expense_cents: number | null; balance_cents: number | null };
};

/** Proveniência verificável = página + trecho original preservados. */
export function hasVerifiableProvenance(t: { provenance: CanonicalProvenance }): boolean {
  return t.provenance.page_number !== null && !!t.provenance.source_text && t.provenance.source_text.trim().length > 2;
}

export function emptyExtraction(source: CanonicalSource): CanonicalExtraction {
  return {
    source,
    transactions: [],
    unparsed_rows: [],
    layout_confidence: 0,
    declared_totals: { income_cents: null, expense_cents: null, balance_cents: null },
  };
}
