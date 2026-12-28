/**
 * NEXORA — CANONICAL -> FINANCIAL BRAIN ADAPTER
 *
 * Converte registros do Canonical Financial Model (OFX/XLSX estruturados) para
 * FinancialTransaction, reaproveitando integralmente a inteligência existente
 * (categorização, flow_type, método, semântica). Nenhum valor é recalculado.
 */
import { classifyFlow, type FinancialTransaction } from "./financial-brain.server";
import { categorize, detectMethod } from "./finance-parser.server";
import type { CanonicalTransaction } from "./financial-canonical-model";

function uid(seed: string, i: number): string {
  let h = 2166136261;
  const s = `${seed}#${i}`;
  for (let k = 0; k < s.length; k++) {
    h ^= s.charCodeAt(k);
    h = Math.imul(h, 16777619);
  }
  return `tx_${(h >>> 0).toString(16)}_${i}`;
}

export function canonicalToFinancial(txs: CanonicalTransaction[], seed = "canonical"): FinancialTransaction[] {
  return txs.map((t, i) => {
    const ctx = `${t.description} ${t.transaction_type ?? ""}`;
    const flow = classifyFlow(ctx, t.direction);
    return {
      id: uid(seed, i),
      date: t.date,
      description: t.description,
      amount: Math.round(t.amount_cents) / 100,
      amount_cents: Math.round(t.amount_cents),
      direction: t.direction,
      flow_type: flow.flow_type,
      affects_result: flow.affects_result,
      category: t.category ?? categorize(ctx),
      merchant: t.merchant,
      raw_description: t.provenance.source_text ?? t.description,
      method: t.payment_method ?? detectMethod(ctx),
      source_document_id: t.provenance.document_id,
      source_page: t.provenance.page_number,
      source_text: t.provenance.source_text,
      confidence: t.confidence,
    };
  });
}
