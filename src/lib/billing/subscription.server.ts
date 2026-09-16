/**
 * BILLING ENGINE DA NEXORA — SERVER ONLY.
 *
 * Autoridade única sobre: elegibilidade, ativação do trial, assinatura,
 * pagamentos, entitlements e processamento idempotente de webhooks.
 * O frontend nunca concede plano, nunca altera status e nunca confirma
 * pagamento.
 */
import {
  ELIGIBILITY_MESSAGES,
  TERMS_VERSION,
  TRIAL_DAYS,
  computeTrialWindow,
  evaluateTrialEligibility,
  grantsPro,
  isCreditCardMethod,
  mapProviderPaymentStatus,
  mapProviderSubscriptionStatus,
  stripSensitive,
  subscriptionStatusAfterPayment,
  type PaymentStatus,
  type SubscriptionStatus,
} from "./billing-core";
import * as provider from "./mercadopago.server";

type Admin = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
async function db(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const T = {
  subs: "subscriptions" as never,
  pays: "payments" as never,
  methods: "payment_methods_safe" as never,
  hooks: "billing_webhook_events" as never,
  elig: "trial_eligibility" as never,
  terms: "terms_acceptances" as never,
};

export type PlanInfo = {
  slug: string;
  name: string;
  priceCents: number;
  features: string[];
};

/** Plano vindo do banco — preço e benefícios nunca vêm do frontend. */
export async function getPlan(slug = "pro"): Promise<PlanInfo> {
  const supabase = await db();
  const { data } = await supabase
    .from("plans")
    .select("slug,name,price_cents,features")
    .eq("slug", slug)
    .maybeSingle();
  const row = data as { slug: string; name: string; price_cents: number; features: unknown } | null;
  return {
    slug: row?.slug ?? slug,
    name: row?.name ?? "Nexora Pro",
    priceCents: row?.price_cents ?? 0,
    features: Array.isArray(row?.features) ? (row?.features as string[]) : [],
  };
}

export type SubscriptionRow = {
  id: string;
  user_id: string;
  plan_slug: string;
  provider: string;
  provider_subscription_id: string | null;
  status: SubscriptionStatus;
  amount_cents: number;
  currency: string;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  terms_version: string | null;
  terms_accepted_at: string | null;
  created_at: string;
};

export async function getActiveSubscription(userId: string): Promise<SubscriptionRow | null> {
  const supabase = await db();
  const { data } = await supabase
    .from(T.subs)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1);
  const rows = (data ?? []) as unknown as SubscriptionRow[];
  return rows[0] ?? null;
}

/** Elegibilidade autoritativa do teste grátis. */
export async function checkTrialEligibility(userId: string) {
  const supabase = await db();
  const [{ data: elig }, { data: profile }, { data: subs }] = await Promise.all([
    supabase.from(T.elig).select("eligible,trial_used_at").eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("trial_used,subscription_status").eq("id", userId).maybeSingle(),
    supabase.from(T.subs).select("status").eq("user_id", userId),
  ]);
  const list = (subs ?? []) as unknown as Array<{ status: SubscriptionStatus }>;
  const result = evaluateTrialEligibility({
    eligibleFlag: (elig as { eligible?: boolean } | null)?.eligible ?? true,
    trialUsedAt: (elig as { trial_used_at?: string | null } | null)?.trial_used_at ?? null,
    profileTrialUsed: (profile as { trial_used?: boolean } | null)?.trial_used ?? false,
    hasActiveSubscription: list.some((s) => s.status === "active" || s.status === "trialing"),
    hasOpenSubscription: false,
  });
  return {
    ...result,
    message: result.reason ? (ELIGIBILITY_MESSAGES[result.reason] ?? "Conta não elegível.") : null,
  };
}

/** Registro imutável do aceite dos Termos de Uso. */
export async function recordTermsAcceptance(
  userId: string,
  termsVersion: string,
  metadata: Record<string, unknown> = {},
) {
  const supabase = await db();
  await supabase.from(T.terms).insert({
    user_id: userId,
    terms_version: termsVersion,
    context: "trial_signup",
    metadata_safe: stripSensitive(metadata) as Record<string, unknown>,
  } as never);
}

export type StartTrialInput = {
  userId: string;
  email: string;
  cardTokenId: string;
  paymentMethod: string;
  brand?: string | null;
  last4?: string | null;
  acceptedTerms: boolean;
  termsVersion: string;
  ipMasked?: string | null;
  userAgent?: string | null;
};

/** Ativa o teste grátis: termos + cartão de crédito + elegibilidade + provedor. */
export async function startTrialWithCard(input: StartTrialInput) {
  if (!input.acceptedTerms) throw new Error("TERMS_NOT_ACCEPTED");
  if (!isCreditCardMethod(input.paymentMethod)) throw new Error("PAYMENT_METHOD_NOT_ALLOWED");
  if (!provider.providerConfigured()) throw new Error("PROVIDER_NOT_CONFIGURED");

  const eligibility = await checkTrialEligibility(input.userId);
  if (!eligibility.eligible) throw new Error(`TRIAL_NOT_ELIGIBLE: ${eligibility.reason}`);

  // Valida o token de cartão diretamente no provedor (nada sensível é salvo).
  const card = await provider.getCardToken(input.cardTokenId);
  if (!card?.id) throw new Error("CARD_TOKEN_INVALID");
  const last4 = card.last_four_digits ?? input.last4 ?? null;

  const plan = await getPlan("pro");
  const supabase = await db();
  const now = Date.now();
  const window = computeTrialWindow(now, TRIAL_DAYS);

  // Assinatura local (incomplete) antes de chamar o provedor.
  const { data: created, error: subErr } = await supabase
    .from(T.subs)
    .insert({
      user_id: input.userId,
      plan_slug: plan.slug,
      provider: "mercadopago",
      status: "incomplete",
      amount_cents: plan.priceCents,
      currency: "BRL",
      terms_version: input.termsVersion,
      terms_accepted_at: new Date(now).toISOString(),
    } as never)
    .select("id")
    .single();
  if (subErr || !created) throw new Error("SUBSCRIPTION_CREATE_FAILED");
  const subscriptionId = (created as { id: string }).id;

  await recordTermsAcceptance(input.userId, input.termsVersion, {
    subscription_id: subscriptionId,
    ip_masked: input.ipMasked,
    user_agent: input.userAgent,
    trial_days: TRIAL_DAYS,
  });

  let preapproval: provider.Preapproval;
  try {
    preapproval = await provider.createPreapproval({
      email: input.email,
      cardTokenId: input.cardTokenId,
      amount: plan.priceCents / 100,
      reason: `${plan.name} — assinatura mensal`,
      externalReference: `nexora_sub:${subscriptionId}`,
      trialDays: TRIAL_DAYS,
    });
  } catch (error) {
    await supabase
      .from(T.subs)
      .update({ status: "incomplete" } as never)
      .eq("id", subscriptionId);
    throw error;
  }

  await supabase
    .from(T.subs)
    .update({
      provider_subscription_id: String(preapproval.id),
      provider_customer_id: preapproval.payer_id ? String(preapproval.payer_id) : null,
    } as never)
    .eq("id", subscriptionId);

  await supabase.from(T.methods).insert({
    user_id: input.userId,
    provider: "mercadopago",
    provider_payment_method_id: String(preapproval.id),
    provider_customer_id: preapproval.payer_id ? String(preapproval.payer_id) : null,
    method_type: "credit_card",
    brand: input.brand ?? null,
    last4,
    holder_name_masked: card.cardholder?.name ? maskName(card.cardholder.name) : null,
    exp_month: card.expiration_month ?? null,
    exp_year: card.expiration_year ?? null,
    status: "active",
    is_default: true,
  } as never);

  // Ativação do trial: SQL security definer com trava anti-concorrência.
  const { error: actErr } = await supabase.rpc("nexora_activate_trial" as never, {
    _user_id: input.userId,
    _subscription_id: subscriptionId,
    _days: TRIAL_DAYS,
  } as never);
  if (actErr) throw new Error("TRIAL_NOT_ELIGIBLE: activation_failed");

  return {
    subscriptionId,
    providerSubscriptionId: String(preapproval.id),
    status: "trialing" as SubscriptionStatus,
    trialStartsAt: window.startsAt,
    trialEndsAt: window.endsAt,
    firstChargeAt: window.firstChargeAt,
    plan,
    card: { brand: input.brand ?? null, last4 },
  };
}

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.map((p, i) => (i === 0 ? p : `${p.slice(0, 1)}.`)).join(" ");
}

/** Cancela a assinatura (inclusive durante o trial). Preserva histórico. */
export async function cancelSubscription(userId: string) {
  const supabase = await db();
  const sub = await getActiveSubscription(userId);
  if (!sub) throw new Error("SUBSCRIPTION_NOT_FOUND");
  if (sub.status === "canceled") return { ok: true, alreadyCanceled: true };

  if (sub.provider_subscription_id) {
    try {
      await provider.cancelPreapproval(sub.provider_subscription_id);
    } catch (error) {
      console.error("[billing] falha ao cancelar no provedor", (error as Error).message);
    }
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from(T.subs)
    .update({ status: "canceled", canceled_at: nowIso, cancel_at_period_end: false } as never)
    .eq("id", sub.id);
  await supabase
    .from(T.methods)
    .update({ status: "inactive" } as never)
    .eq("user_id", userId);
  await syncProfileFromSubscription(userId);
  await logEvent(userId, "subscription_canceled", { subscription_id: sub.id });
  {
    const { emitSubscriptionCanceledEmail } = await import("@/lib/email/billing-events.server");
    await emitSubscriptionCanceledEmail({
      userId,
      subscriptionId: sub.id,
      planSlug: sub.plan_slug,
      accessUntil: sub.current_period_end ?? sub.trial_ends_at,
    });
  }
  return { ok: true, canceledAt: nowIso };
}

/** Troca o cartão cadastrado (novo token gerado pelo provedor no navegador). */
export async function updateCard(userId: string, cardTokenId: string, brand?: string | null) {
  const supabase = await db();
  const sub = await getActiveSubscription(userId);
  if (!sub?.provider_subscription_id) throw new Error("SUBSCRIPTION_NOT_FOUND");
  const card = await provider.getCardToken(cardTokenId);
  if (!card?.id) throw new Error("CARD_TOKEN_INVALID");
  await provider.updatePreapprovalCard(sub.provider_subscription_id, cardTokenId);

  await supabase.from(T.methods).update({ status: "inactive", is_default: false } as never).eq("user_id", userId);
  await supabase.from(T.methods).insert({
    user_id: userId,
    provider: "mercadopago",
    provider_payment_method_id: sub.provider_subscription_id,
    method_type: "credit_card",
    brand: brand ?? null,
    last4: card.last_four_digits ?? null,
    holder_name_masked: card.cardholder?.name ? maskName(card.cardholder.name) : null,
    exp_month: card.expiration_month ?? null,
    exp_year: card.expiration_year ?? null,
    status: "active",
    is_default: true,
  } as never);
  await logEvent(userId, "payment_method_updated", { subscription_id: sub.id });
  return { ok: true, last4: card.last_four_digits ?? null };
}

async function logEvent(userId: string, event: string, metadata: Record<string, unknown>) {
  const supabase = await db();
  await supabase.rpc("log_billing_event" as never, {
    _user_id: userId,
    _event: event,
    _plan_before: null,
    _plan_after: null,
    _trial_status: null,
    _metadata: stripSensitive(metadata) as Record<string, unknown>,
  } as never);
}

/** Espelha o estado da assinatura no perfil (fonte dos entitlements). */
export async function syncProfileFromSubscription(userId: string) {
  const supabase = await db();
  const sub = await getActiveSubscription(userId);
  const pro = sub ? grantsPro(sub.status) : false;
  const paid = sub?.status === "active";
  await supabase
    .from("profiles")
    .update({
      subscription_status: paid ? "active" : sub?.status === "canceled" ? "canceled" : sub?.status === "past_due" || sub?.status === "payment_failed" ? "past_due" : "none",
      plan: pro ? "pro" : "free",
      plan_source: paid ? "paid" : sub?.status === "trialing" ? "trial" : "free",
      trial_status:
        sub?.status === "active" ? "converted" : sub?.status === "trialing" ? "active" : "expired",
    } as never)
    .eq("id", userId);
  await supabase.rpc("sync_billing_state" as never, { _user_id: userId } as never);
}

/* ============================ WEBHOOK ============================ */

export type WebhookOutcome = { ok: boolean; duplicate?: boolean; handled?: string; reason?: string };

/** Processa evento do provedor de forma idempotente e auditada. */
export async function processProviderEvent(params: {
  eventId: string;
  type: string;
  resourceId: string;
  payload: Record<string, unknown>;
}): Promise<WebhookOutcome> {
  const supabase = await db();

  const { error: dupErr } = await supabase.from(T.hooks).insert({
    provider: "mercadopago",
    provider_event_id: params.eventId,
    event_type: params.type,
    payload_safe: stripSensitive(params.payload) as Record<string, unknown>,
  } as never);
  if (dupErr) {
    if (String(dupErr.code) === "23505") return { ok: true, duplicate: true };
    throw new Error("WEBHOOK_PERSIST_FAILED");
  }

  let handled = "ignored";
  try {
    if (params.type.startsWith("subscription_preapproval")) {
      handled = await handlePreapprovalEvent(params.resourceId);
    } else if (params.type.startsWith("subscription_authorized_payment")) {
      handled = await handleAuthorizedPayment(params.resourceId);
    } else if (params.type === "payment") {
      handled = await handlePaymentEvent(params.resourceId);
    }
    await supabase
      .from(T.hooks)
      .update({ processed: true, processed_at: new Date().toISOString() } as never)
      .eq("provider", "mercadopago")
      .eq("provider_event_id", params.eventId);
  } catch (error) {
    await supabase
      .from(T.hooks)
      .update({ processed: false, error: (error as Error).message.slice(0, 400) } as never)
      .eq("provider", "mercadopago")
      .eq("provider_event_id", params.eventId);
    throw error;
  }
  return { ok: true, handled };
}

async function findSubscriptionByProviderId(providerSubId: string): Promise<SubscriptionRow | null> {
  const supabase = await db();
  const { data } = await supabase
    .from(T.subs)
    .select("*")
    .eq("provider_subscription_id", providerSubId)
    .maybeSingle();
  return (data as unknown as SubscriptionRow) ?? null;
}

async function handlePreapprovalEvent(id: string): Promise<string> {
  const pre = await provider.getPreapproval(id);
  const sub = await findSubscriptionByProviderId(String(pre.id));
  if (!sub) return "subscription_not_found";
  const status = mapProviderSubscriptionStatus(pre.status);
  // Não rebaixa um trial em andamento por "authorized" do provedor.
  const next: SubscriptionStatus = sub.status === "trialing" && status === "active" ? "trialing" : status;
  const supabase = await db();
  await supabase.from(T.subs).update({ status: next } as never).eq("id", sub.id);
  await syncProfileFromSubscription(sub.user_id);
  return `preapproval_${next}`;
}

async function handleAuthorizedPayment(id: string): Promise<string> {
  const ap = await provider.getAuthorizedPayment(id);
  if (!ap.preapproval_id) return "no_preapproval";
  const sub = await findSubscriptionByProviderId(String(ap.preapproval_id));
  if (!sub) return "subscription_not_found";
  const status = mapProviderPaymentStatus(ap.payment?.status ?? ap.status);
  await applyPayment({
    sub,
    providerPaymentId: String(ap.payment?.id ?? ap.id),
    invoiceId: String(ap.id),
    amountCents: Math.round((ap.transaction_amount ?? sub.amount_cents / 100) * 100),
    status,
    description: "Assinatura Nexora Pro",
    failureReason: ap.payment?.status_detail ?? null,
  });
  return `authorized_payment_${status}`;
}

async function handlePaymentEvent(id: string): Promise<string> {
  const pay = await provider.getPayment(id);
  const ref = String(pay.external_reference ?? "");
  const supabase = await db();
  let sub: SubscriptionRow | null = null;
  if (ref.startsWith("nexora_sub:")) {
    const { data } = await supabase.from(T.subs).select("*").eq("id", ref.slice(11)).maybeSingle();
    sub = (data as unknown as SubscriptionRow) ?? null;
  }
  if (!sub) return "subscription_not_found";
  const status = mapProviderPaymentStatus(pay.status);
  await applyPayment({
    sub,
    providerPaymentId: String(pay.id),
    invoiceId: null,
    amountCents: Math.round((pay.transaction_amount ?? 0) * 100),
    status,
    description: pay.description ?? "Assinatura Nexora Pro",
    failureReason: pay.status_detail ?? null,
  });
  return `payment_${status}`;
}

async function applyPayment(input: {
  sub: SubscriptionRow;
  providerPaymentId: string;
  invoiceId: string | null;
  amountCents: number;
  status: PaymentStatus;
  description: string;
  failureReason: string | null;
}) {
  const supabase = await db();
  const nowIso = new Date().toISOString();
  await supabase.from(T.pays).upsert(
    {
      user_id: input.sub.user_id,
      subscription_id: input.sub.id,
      provider: "mercadopago",
      provider_payment_id: input.providerPaymentId,
      invoice_id: input.invoiceId,
      description: input.description,
      amount_cents: input.amountCents,
      currency: "BRL",
      status: input.status,
      payment_type: "credit_card",
      paid_at: input.status === "paid" ? nowIso : null,
      failed_at: input.status === "failed" ? nowIso : null,
      failure_reason_safe: input.failureReason,
    } as never,
    { onConflict: "provider,provider_payment_id" },
  );

  const nextStatus = subscriptionStatusAfterPayment(input.status);
  if (nextStatus) {
    const periodStart = nowIso;
    const periodEnd = new Date(Date.now() + 30 * 86_400_000).toISOString();
    await supabase
      .from(T.subs)
      .update(
        nextStatus === "active"
          ? ({
              status: "active",
              current_period_start: periodStart,
              current_period_end: periodEnd,
            } as never)
          : ({ status: nextStatus } as never),
      )
      .eq("id", input.sub.id);
    await syncProfileFromSubscription(input.sub.user_id);
    await logEvent(input.sub.user_id, `payment_${input.status}`, {
      subscription_id: input.sub.id,
      provider_payment_id: input.providerPaymentId,
      amount_cents: input.amountCents,
    });

    const emails = await import("@/lib/email/billing-events.server");
    if (input.status === "paid") {
      await emails.emitPaymentConfirmedEmail({
        userId: input.sub.user_id,
        subscriptionId: input.sub.id,
        planSlug: input.sub.plan_slug,
        amountCents: input.amountCents || input.sub.amount_cents,
        providerPaymentId: input.providerPaymentId,
        periodEnd: nextStatus === "active" ? periodEnd : input.sub.current_period_end,
      });
    } else if (input.status === "failed") {
      await emails.emitPaymentFailedEmail({
        userId: input.sub.user_id,
        subscriptionId: input.sub.id,
        planSlug: input.sub.plan_slug,
        amountCents: input.amountCents || input.sub.amount_cents,
        providerPaymentId: input.providerPaymentId,
        failureReason: input.failureReason,
      });
    }
  }
}

export { TERMS_VERSION, TRIAL_DAYS };
