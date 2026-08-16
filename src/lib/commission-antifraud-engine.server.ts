/**
 * NEXORA — COMMISSION ANTIFRAUD ENGINE (server-only)
 *
 * UPLOAD → OCR/VISÃO → EXTRAÇÃO → REGRAS DETERMINÍSTICAS → DUPLICIDADE →
 * COMPARAÇÃO COM TRANSAÇÃO REAL → SCORE → STATUS
 *
 * A IA NUNCA tem autoridade financeira: ela apenas produz uma análise.
 * O status final é decidido por regras determinísticas neste módulo.
 */
import { officialCommissionCents } from "@/lib/affiliate-core.server";

export type ProofAnalysis = {
  payment_detected: boolean;
  amount: number | null;
  recipient_detected: boolean;
  recipient_matches_nexora: boolean;
  date_detected: boolean;
  date: string | null;
  transaction_identifier_detected: boolean;
  transaction_identifier: string | null;
  image_quality: "high" | "medium" | "low";
  possible_manipulation: boolean;
  confidence: number;
  notes?: string;
};

const EMPTY: ProofAnalysis = {
  payment_detected: false,
  amount: null,
  recipient_detected: false,
  recipient_matches_nexora: false,
  date_detected: false,
  date: null,
  transaction_identifier_detected: false,
  transaction_identifier: null,
  image_quality: "low",
  possible_manipulation: false,
  confidence: 0,
};

const SYSTEM = `Você é um analista antifraude de comprovantes de pagamento brasileiros (PIX, cartão, boleto).
Analise a imagem e extraia SOMENTE fatos observáveis. Nunca invente dados.
Responda EXCLUSIVAMENTE com JSON válido, sem markdown, no formato:
{"payment_detected":bool,"amount":number|null,"recipient_detected":bool,"recipient_matches_nexora":bool,"date_detected":bool,"date":"YYYY-MM-DD"|null,"transaction_identifier_detected":bool,"transaction_identifier":string|null,"image_quality":"high"|"medium"|"low","possible_manipulation":bool,"confidence":number,"notes":string}
"recipient_matches_nexora" só é true se o destinatário citar Nexora (ou razão social/CNPJ relacionado).
"image_quality" é "low" quando o comprovante está ilegível, cortado ou genérico.`;

export async function analyzeProofImage(dataUrl: string): Promise<ProofAnalysis> {
  try {
    const { aiGateway } = await import("@/lib/ai/gateway.server");
    const res = await aiGateway.generate({
      taskType: "medium",
      flow: "commission-antifraud",
      brainName: "antifraud",
      rateLimit: false,
      request: {
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: [
              { type: "text", text: "Analise este comprovante e devolva o JSON." },
              { type: "image", image: dataUrl },
            ],
          },
        ],
        temperature: 0,
      } as never,
    });
    const raw = (res.text ?? "").replace(/```json|```/g, "").trim();
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end < 0) return EMPTY;
    const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<ProofAnalysis>;
    return { ...EMPTY, ...parsed } as ProofAnalysis;
  } catch (err) {
    console.error("[antifraud] análise de imagem falhou", err);
    return { ...EMPTY, notes: "AI_UNAVAILABLE" };
  }
}

export type EvaluationInput = {
  analysis: ProofAnalysis;
  planId: string;
  fileHash: string;
  affiliateId: string;
  declaredTransactionId: string | null;
};

export type EvaluationResult = {
  status: "PENDING_OWNER_REVIEW" | "REJECTED" | "DUPLICATE" | "FRAUD_REVIEW";
  reason: string | null;
  matchedTransactionId: string | null;
  transactionMatch: boolean;
  duplicateCheck: Record<string, unknown>;
  score: number;
};

/** Regras determinísticas — única autoridade sobre o destino da conversão. */
export async function evaluateConversion(input: EvaluationInput): Promise<EvaluationResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { saleCents } = officialCommissionCents(input.planId);
  const a = input.analysis;

  // 1) Duplicidade por hash do arquivo
  const { data: dupProof } = await supabaseAdmin
    .from("conversion_proofs")
    .select("id,affiliate_id,conversion_id")
    .eq("file_hash_sha256", input.fileHash)
    .maybeSingle();
  if (dupProof) {
    return {
      status: "DUPLICATE",
      reason: "DUPLICATE_PROOF: este comprovante já foi utilizado.",
      matchedTransactionId: null,
      transactionMatch: false,
      duplicateCheck: { duplicate: true, proof_id: dupProof.id },
      score: 0,
    };
  }

  // 2) Transação real da Nexora (fonte principal da verdade)
  let matchedTransactionId: string | null = null;
  let transactionMatch = false;
  const ref = (input.declaredTransactionId ?? a.transaction_identifier ?? "").trim();
  if (ref) {
    const { data: sale } = await supabaseAdmin
      .from("payment_sales")
      .select("id,external_id,amount,status,occurred_at")
      .eq("external_id", ref)
      .maybeSingle();
    if (sale && /paid|approved|pago|aprovad/i.test(String(sale.status))) {
      const cents = Math.round(Number(sale.amount) * 100);
      if (Math.abs(cents - saleCents) <= 1) {
        // a mesma transação não pode ser vinculada a dois afiliados
        const { data: taken } = await supabaseAdmin
          .from("affiliate_conversions")
          .select("id,affiliate_id")
          .eq("matched_transaction_id", ref)
          .maybeSingle();
        if (taken && taken.affiliate_id !== input.affiliateId) {
          return {
            status: "FRAUD_REVIEW",
            reason: "TRANSACTION_ALREADY_LINKED: transação já vinculada a outro afiliado.",
            matchedTransactionId: null,
            transactionMatch: false,
            duplicateCheck: { transaction_conflict: true },
            score: 0,
          };
        }
        matchedTransactionId = ref;
        transactionMatch = true;
      }
    }
  }

  // 3) Qualidade / integridade do comprovante
  if (a.possible_manipulation) {
    return {
      status: "FRAUD_REVIEW",
      reason: "POSSIBLE_MANIPULATION: indícios de edição na imagem.",
      matchedTransactionId,
      transactionMatch,
      duplicateCheck: { duplicate: false },
      score: 0,
    };
  }

  const failures: string[] = [];
  if (!a.payment_detected) failures.push("PAYMENT_NOT_DETECTED");
  if (a.image_quality === "low") failures.push("LOW_QUALITY_OR_CROPPED");
  if (!a.date_detected) failures.push("DATE_NOT_DETECTED");
  if (!a.recipient_detected) failures.push("RECIPIENT_NOT_DETECTED");
  if (!transactionMatch && !a.recipient_matches_nexora) failures.push("RECIPIENT_NOT_NEXORA");
  if (a.amount != null && Math.abs(Math.round(a.amount * 100) - saleCents) > 1 && !transactionMatch) {
    failures.push("AMOUNT_MISMATCH");
  }

  if (failures.length) {
    return {
      status: "REJECTED",
      reason: failures.join(", "),
      matchedTransactionId,
      transactionMatch,
      duplicateCheck: { duplicate: false },
      score: Number(a.confidence ?? 0),
    };
  }

  // 4) Mesmo com IA aprovando, exige revisão do Owner antes de creditar
  return {
    status: "PENDING_OWNER_REVIEW",
    reason: null,
    matchedTransactionId,
    transactionMatch,
    duplicateCheck: { duplicate: false },
    score: Number(a.confidence ?? 0),
  };
}
