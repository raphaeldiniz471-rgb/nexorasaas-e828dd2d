/**
 * NÚCLEO PURO DO BILLING DA NEXORA (sem rede, sem banco).
 *
 * Contém: duração/ datas do trial, elegibilidade, mapeamento de status do
 * provedor, chave de idempotência de webhook e regras de método de pagamento.
 * Tudo aqui é determinístico e testável.
 */

export const TRIAL_DAYS = 15;
export const TERMS_VERSION = "2026-09-01";
export const DAY_MS = 86_400_000;

/** Único método de pagamento aceito para iniciar o teste grátis. */
export const ALLOWED_TRIAL_PAYMENT_METHODS = ["credit_card"] as const;
export type AllowedPaymentMethod = (typeof ALLOWED_TRIAL_PAYMENT_METHODS)[number];

/** Tipos de cartão/meio de pagamento que o provedor pode devolver. */
export function isCreditCardMethod(providerMethodType: string | null | undefined): boolean {
  return String(providerMethodType ?? "").toLowerCase() === "credit_card";
}

export type SubscriptionStatus =
  | "incomplete"
  | "trialing"
  | "active"
  | "past_due"
  | "payment_failed"
  | "unpaid"
  | "canceled"
  | "expired";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded" | "canceled";

/** Status que concedem entitlements Pro. */
const PRO_STATUSES: SubscriptionStatus[] = ["trialing", "active"];

export function grantsPro(status: SubscriptionStatus | string | null | undefined): boolean {
  return PRO_STATUSES.includes(status as SubscriptionStatus);
}

/** Janela do trial calculada SEMPRE com o relógio do servidor. */
export function computeTrialWindow(nowMs: number, days = TRIAL_DAYS) {
  const start = new Date(nowMs);
  const end = new Date(nowMs + days * DAY_MS);
  return {
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    firstChargeAt: end.toISOString(),
    days,
  };
}

export function daysLeft(endsAtIso: string | null | undefined, nowMs: number): number {
  if (!endsAtIso) return 0;
  const end = new Date(endsAtIso).getTime();
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, Math.ceil((end - nowMs) / DAY_MS));
}

/** Texto humano do contador do trial (pt-BR). */
export function trialCountdownLabel(endsAtIso: string | null | undefined, nowMs: number): string {
  const d = daysLeft(endsAtIso, nowMs);
  if (d <= 0) return "Seu teste termina hoje.";
  if (d === 1) return "Seu teste termina amanhã.";
  return `Restam ${d} dias.`;
}

export type EligibilityInput = {
  trialUsedAt?: string | null;
  eligibleFlag?: boolean | null;
  profileTrialUsed?: boolean | null;
  hasActiveSubscription?: boolean | null;
  hasOpenSubscription?: boolean | null;
};

export type EligibilityResult = { eligible: boolean; reason: string | null };

/** Autoridade de elegibilidade do trial (avaliada no backend). */
export function evaluateTrialEligibility(input: EligibilityInput): EligibilityResult {
  if (input.hasActiveSubscription) return { eligible: false, reason: "already_subscribed" };
  if (input.hasOpenSubscription) return { eligible: false, reason: "subscription_in_progress" };
  if (input.trialUsedAt) return { eligible: false, reason: "trial_already_used" };
  if (input.profileTrialUsed) return { eligible: false, reason: "trial_already_used" };
  if (input.eligibleFlag === false) return { eligible: false, reason: "not_eligible" };
  return { eligible: true, reason: null };
}

export const ELIGIBILITY_MESSAGES: Record<string, string> = {
  already_subscribed: "Você já possui uma assinatura ativa.",
  subscription_in_progress: "Já existe uma ativação de assinatura em andamento.",
  trial_already_used: "Você já utilizou o teste grátis de 15 dias.",
  not_eligible: "Sua conta não está elegível ao teste grátis.",
};

/** Mapeia status de assinatura do Mercado Pago para o modelo interno. */
export function mapProviderSubscriptionStatus(raw: string | null | undefined): SubscriptionStatus {
  switch (String(raw ?? "").toLowerCase()) {
    case "authorized":
      return "active";
    case "pending":
      return "incomplete";
    case "paused":
      return "past_due";
    case "cancelled":
    case "canceled":
      return "canceled";
    case "finished":
      return "expired";
    default:
      return "incomplete";
  }
}

/** Mapeia status de pagamento do Mercado Pago para o modelo interno. */
export function mapProviderPaymentStatus(raw: string | null | undefined): PaymentStatus {
  switch (String(raw ?? "").toLowerCase()) {
    case "approved":
    case "accredited":
      return "paid";
    case "authorized":
    case "in_process":
    case "in_mediation":
    case "pending":
      return "pending";
    case "rejected":
    case "recovered":
      return "failed";
    case "refunded":
    case "charged_back":
      return "refunded";
    case "cancelled":
    case "canceled":
      return "canceled";
    default:
      return "pending";
  }
}

/** Status da assinatura resultante de um pagamento. */
export function subscriptionStatusAfterPayment(payment: PaymentStatus): SubscriptionStatus | null {
  if (payment === "paid") return "active";
  if (payment === "failed") return "payment_failed";
  return null;
}

/** Chave única de idempotência por evento do provedor. */
export function webhookEventKey(provider: string, params: Record<string, unknown>): string {
  const id =
    params["id"] ?? params["data.id"] ?? (params["data"] as { id?: unknown })?.id ?? params["resource"];
  const type = params["type"] ?? params["topic"] ?? params["action"] ?? "event";
  return `${provider}:${String(type)}:${String(id ?? "unknown")}`;
}

/** Nunca persistir dados sensíveis do cartão. */
const SENSITIVE = /(card_number|security_code|cvv|cvc|pin|full_number|number)/i;
export function stripSensitive<T>(value: T, depth = 0): unknown {
  if (depth > 5) return "[deep]";
  if (Array.isArray(value)) return value.slice(0, 30).map((v) => stripSensitive(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE.test(k) ? "[REDACTED]" : stripSensitive(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Data longa em pt-BR a partir de um ISO gerado pelo servidor. */
export function formatLongDate(iso: string | null | undefined, timeZone = "America/Sao_Paulo"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone });
}
