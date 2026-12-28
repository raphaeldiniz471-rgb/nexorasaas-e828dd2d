/**
 * Provedor de pagamento (Mercado Pago) — SERVER ONLY.
 *
 * A Nexora nunca toca no número do cartão: o cartão é tokenizado no navegador
 * pelo SDK do provedor e aqui só trafegam o `card_token_id` e dados seguros.
 */
const API = "https://api.mercadopago.com";

function token(): string {
  const t = process.env["MP_ACCESS_TOKEN"];
  if (!t) throw new Error("PROVIDER_NOT_CONFIGURED");
  return t;
}

export function providerConfigured(): boolean {
  return Boolean(process.env["MP_ACCESS_TOKEN"]);
}

export function providerPublicKey(): string | null {
  return process.env["MP_PUBLIC_KEY"] ?? null;
}

export function siteOrigin(): string {
  return process.env["PUBLIC_SITE_URL"] ?? "https://mynexora.org";
}

async function mp<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const msg = (json as { message?: string })?.message ?? `provider_error_${res.status}`;
    console.error(`[billing/mp] ${path} falhou [${res.status}]: ${msg}`);
    throw new Error(`PROVIDER_ERROR: ${msg}`);
  }
  return json as T;
}

export type CardTokenInfo = {
  id: string;
  last_four_digits?: string;
  first_six_digits?: string;
  expiration_month?: number;
  expiration_year?: number;
  cardholder?: { name?: string };
  status?: string;
};

/** Confere no provedor que o token de cartão existe e é válido. */
export function getCardToken(cardTokenId: string) {
  return mp<CardTokenInfo>(`/v1/card_tokens/${encodeURIComponent(cardTokenId)}`);
}

export type Preapproval = {
  id: string;
  status: string;
  payer_id?: number | string;
  external_reference?: string;
  next_payment_date?: string;
  auto_recurring?: { transaction_amount?: number; currency_id?: string };
};

/** Cria a assinatura real no provedor, com teste grátis e cobrança automática. */
export function createPreapproval(input: {
  email: string;
  cardTokenId: string;
  amount: number;
  reason: string;
  externalReference: string;
  trialDays: number;
}) {
  return mp<Preapproval>("/preapproval", {
    method: "POST",
    body: JSON.stringify({
      reason: input.reason,
      external_reference: input.externalReference,
      payer_email: input.email,
      card_token_id: input.cardTokenId,
      back_url: `${siteOrigin()}/planos`,
      notification_url: `${siteOrigin()}/api/public/webhooks/nexora-billing`,
      status: "authorized",
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: input.amount,
        currency_id: "BRL",
        free_trial: { frequency: input.trialDays, frequency_type: "days" },
      },
    }),
  });
}

export function getPreapproval(id: string) {
  return mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`);
}

export function cancelPreapproval(id: string) {
  return mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ status: "cancelled" }),
  });
}

/** Troca o cartão de uma assinatura existente (novo token do provedor). */
export function updatePreapprovalCard(id: string, cardTokenId: string) {
  return mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ card_token_id: cardTokenId }),
  });
}

export type AuthorizedPayment = {
  id: string | number;
  preapproval_id?: string;
  status?: string;
  transaction_amount?: number;
  currency_id?: string;
  date_created?: string;
  payment?: { id?: number | string; status?: string; status_detail?: string };
};

export function getAuthorizedPayment(id: string) {
  return mp<AuthorizedPayment>(`/authorized_payments/${encodeURIComponent(id)}`);
}

export type ProviderPayment = {
  id: number | string;
  status?: string;
  status_detail?: string;
  transaction_amount?: number;
  currency_id?: string;
  date_approved?: string;
  external_reference?: string;
  metadata?: Record<string, unknown>;
  payment_type_id?: string;
  description?: string;
};

export function getPayment(id: string) {
  return mp<ProviderPayment>(`/v1/payments/${encodeURIComponent(id)}`);
}
