/**
 * NEXORA — CAMADA ÚNICA DE COBRANÇA MERCADO PAGO (SERVER ONLY).
 *
 * Regras:
 * - Access Token só aqui (backend). Nunca no frontend.
 * - Device ID do antifraude vai no header oficial `X-meli-session-id`.
 * - Idempotência determinística: mesmo pedido + mesmo token = uma cobrança.
 * - Log seguro de cada tentativa (sem cartão, sem CVV, sem credenciais).
 */

export type MpPayment = Record<string, any>;

/** Mensagem para o cliente — nunca expõe código técnico. */
export function friendlyRejection(statusDetail: string, status: string): string {
  switch (statusDetail) {
    case "cc_rejected_bad_filled_card_number":
      return "Confira o número do cartão e tente novamente.";
    case "cc_rejected_bad_filled_security_code":
      return "Confira o código de segurança (CVV) do cartão.";
    case "cc_rejected_bad_filled_date":
      return "Confira a data de validade do cartão.";
    case "cc_rejected_bad_filled_other":
      return "Confira os dados do cartão e tente novamente.";
    case "cc_rejected_insufficient_amount":
      return "O cartão não tem saldo/limite suficiente. Tente outro cartão ou pague com Pix.";
    case "cc_rejected_call_for_authorize":
      return "Seu banco precisa autorizar esta compra. Ligue para o banco ou pague com Pix.";
    case "cc_rejected_card_disabled":
      return "O cartão está inativo. Fale com seu banco ou use outro cartão.";
    case "cc_rejected_duplicated_payment":
      return "Este pagamento já foi enviado. Aguarde a confirmação antes de tentar de novo.";
    case "cc_rejected_max_attempts":
      return "Muitas tentativas com este cartão. Tente outro cartão ou pague com Pix.";
    case "cc_rejected_high_risk":
    case "cc_rejected_blacklist":
    case "cc_rejected_other_reason":
      return "Não foi possível aprovar este pagamento. Tente outro cartão ou outro meio de pagamento.";
    case "cc_rejected_invalid_installments":
      return "O número de parcelas não é aceito por este cartão.";
    default:
      if (status === "pending" || status === "in_process")
        return "Pagamento em análise. Liberamos assim que for aprovado.";
      if (status === "approved") return "Pagamento aprovado.";
      return "Não foi possível aprovar este pagamento. Tente outro cartão ou outro meio de pagamento.";
  }
}

/**
 * Cria o pagamento no provedor.
 * @param idempotencyKey chave determinística (ex.: `credits:<id>:<cardToken>`)
 */
export async function mpCreatePayment(
  body: Record<string, unknown>,
  opts: { deviceId?: string; idempotencyKey: string },
): Promise<MpPayment> {
  const token = process.env["MP_ACCESS_TOKEN"];
  if (!token) throw new Error("Pagamentos indisponíveis no momento.");
  const res = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": opts.idempotencyKey,
      // Header oficial do antifraude do provedor (device fingerprint).
      ...(opts.deviceId ? { "X-meli-session-id": opts.deviceId } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as MpPayment;
  if (!res.ok) {
    console.error(
      `[mp-charge] erro ${res.status} cause=${json?.["cause"]?.[0]?.code ?? "-"} ref=${String(body["external_reference"] ?? "")}`,
    );
    throw new Error(String(json?.["message"] ?? "Falha ao processar pagamento"));
  }
  return json;
}

/** Consulta o pagamento diretamente na API (fonte da verdade do status). */
export async function mpGetPayment(paymentId: string): Promise<MpPayment | null> {
  const token = process.env["MP_ACCESS_TOKEN"];
  if (!token) return null;
  const res = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) return null;
  return (await res.json()) as MpPayment;
}

/** Log seguro da tentativa: só campos não sensíveis. */
export async function logPaymentAttempt(
  userId: string,
  json: MpPayment,
  description: string,
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const status = String(json["status"] ?? "unknown");
    const detail = String(json["status_detail"] ?? "");
    const amount = Number(json["transaction_amount"] ?? 0);
    console.info(
      `[mp-charge] payment_id=${json["id"]} status=${status} detail=${detail} method=${json["payment_method_id"] ?? "-"} type=${json["payment_type_id"] ?? "-"} amount=${amount} ref=${json["external_reference"] ?? "-"} user=${userId}`,
    );
    await supabaseAdmin.from("payments" as never).insert({
      user_id: userId,
      provider: "mercadopago",
      provider_payment_id: String(json["id"] ?? ""),
      description,
      amount_cents: Math.round(amount * 100),
      currency: String(json["currency_id"] ?? "BRL"),
      status:
        status === "approved"
          ? "paid"
          : status === "rejected"
            ? "failed"
            : status === "cancelled"
              ? "canceled"
              : status === "refunded" || status === "charged_back"
                ? "refunded"
                : "pending",
      payment_type: String(json["payment_type_id"] ?? json["payment_method_id"] ?? ""),
      paid_at: status === "approved" ? new Date().toISOString() : null,
      failed_at: status === "rejected" || status === "cancelled" ? new Date().toISOString() : null,
      failure_reason_safe: status === "approved" ? null : detail || null,
      metadata_safe: {
        provider_status: status,
        status_detail: detail,

        payment_method_id: json["payment_method_id"] ?? null,
        payment_type_id: json["payment_type_id"] ?? null,
        external_reference: json["external_reference"] ?? null,
        date_created: json["date_created"] ?? null,
      },
    } as never);
  } catch (error) {
    console.error("[mp-charge] falha ao registrar tentativa:", (error as Error).message);
  }
}

/** Bloco `additional_info` recomendado pelo provedor para elevar aprovação. */
export function payerInfo(input: {
  email: string;
  holderName?: string;
  docNumber: string;
}) {
  const parts = (input.holderName ?? "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts.length > 1 ? parts.slice(1).join(" ") : parts[0];
  const identification = { type: "CPF", number: input.docNumber.replace(/\D/g, "") };
  return {
    payer: {
      email: input.email,
      ...(first ? { first_name: first, last_name: last } : {}),
      identification,
    },
    // Atenção: `additional_info.payer` NÃO aceita `identification` (a API devolve 400).
    additionalPayer: first ? { first_name: first, last_name: last } : undefined,
  };

}
