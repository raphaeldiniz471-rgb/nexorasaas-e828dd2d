import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

/**
 * Server functions de assinatura/teste grátis.
 *
 * O cliente só LÊ estado e ENVIA o token de cartão gerado pelo provedor.
 * Preço, datas, elegibilidade, status e entitlements são decididos aqui.
 */

function maskIp(ip: string | null): string | null {
  if (!ip) return null;
  if (ip.includes(":")) return `${ip.split(":").slice(0, 3).join(":")}::/48`;
  const p = ip.split(".");
  return p.length === 4 ? `${p[0]}.${p[1]}.${p[2]}.0/24` : null;
}

/** Oferta do teste: plano real, benefícios reais, datas calculadas no servidor. */
export const getTrialOffer = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { getPlan, checkTrialEligibility, getActiveSubscription } = await import(
      "@/lib/billing/subscription.server"
    );
    const { computeTrialWindow, TRIAL_DAYS, TERMS_VERSION } = await import("@/lib/billing/billing-core");
    const { providerPublicKey, providerConfigured } = await import("@/lib/billing/mercadopago.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [plan, eligibility, subscription, { data: profile }] = await Promise.all([
      getPlan("pro"),
      checkTrialEligibility(context.userId),
      getActiveSubscription(context.userId),
      supabaseAdmin.from("profiles").select("has_seen_trial_offer").eq("id", context.userId).maybeSingle(),
    ]);

    const window = computeTrialWindow(Date.now(), TRIAL_DAYS);
    return {
      plan,
      eligibility,
      trialDays: TRIAL_DAYS,
      termsVersion: TERMS_VERSION,
      window,
      hasSeenOffer: (profile as { has_seen_trial_offer?: boolean } | null)?.has_seen_trial_offer ?? false,
      subscriptionStatus: subscription?.status ?? null,
      provider: {
        name: "mercadopago",
        publicKey: providerPublicKey(),
        configured: providerConfigured() && Boolean(providerPublicKey()),
      },
      serverTime: new Date().toISOString(),
    };
  });

/** Marca que o usuário já viu a oferta (não reexibir automaticamente). */
export const dismissTrialOffer = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("profiles")
      .update({ has_seen_trial_offer: true } as never)
      .eq("id", context.userId);
    return { ok: true };
  });

const startSchema = z.object({
  cardTokenId: z.string().trim().min(8).max(200),
  paymentMethod: z.literal("credit_card"),
  brand: z.string().trim().max(40).optional(),
  last4: z.string().regex(/^[0-9]{4}$/).optional(),
  acceptedTerms: z.literal(true),
  termsVersion: z.string().trim().min(3).max(40),
});

/** Ativa o teste grátis de 15 dias após termos + cartão de crédito válido. */
export const startProTrial = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((input) => startSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { startTrialWithCard } = await import("@/lib/billing/subscription.server");
    const req = getRequest();
    const email = (context.claims as { email?: string })?.email ?? "";
    if (!email) throw new Error("EMAIL_REQUIRED");

    try {
      const result = await startTrialWithCard({
        userId: context.userId,
        email,
        cardTokenId: data.cardTokenId,
        paymentMethod: data.paymentMethod,
        brand: data.brand ?? null,
        last4: data.last4 ?? null,
        acceptedTerms: data.acceptedTerms,
        termsVersion: data.termsVersion,
        ipMasked: maskIp(req?.headers.get("cf-connecting-ip") ?? req?.headers.get("x-forwarded-for") ?? null),
        userAgent: req?.headers.get("user-agent")?.slice(0, 200) ?? null,
      });
      return { ok: true as const, ...result };
    } catch (error) {
      const message = (error as Error).message ?? "TRIAL_FAILED";
      console.error("[billing] falha ao ativar trial:", message);
      throw new Error(message);
    }
  });

/** Estado completo da assinatura para a área "Minha assinatura". */
export const getMySubscription = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { getActiveSubscription, getPlan } = await import("@/lib/billing/subscription.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [subscription, plan, { data: method }, { data: payments }] = await Promise.all([
      getActiveSubscription(context.userId),
      getPlan("pro"),
      supabaseAdmin
        .from("payment_methods_safe" as never)
        .select("brand,last4,exp_month,exp_year,status")
        .eq("user_id", context.userId)
        .eq("status", "active")
        .maybeSingle(),
      supabaseAdmin
        .from("payments" as never)
        .select("id,description,amount_cents,currency,status,paid_at,created_at,failure_reason_safe")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    return {
      subscription,
      plan,
      paymentMethod: (method ?? null) as {
        brand: string | null; last4: string | null; exp_month: number | null;
        exp_year: number | null; status: string;
      } | null,
      payments: (payments ?? []) as unknown as Array<{
        id: string; description: string | null; amount_cents: number; currency: string;
        status: string; paid_at: string | null; created_at: string; failure_reason_safe: string | null;
      }>,
      serverTime: new Date().toISOString(),
    };
  });

/** Cancelamento (inclusive durante o trial). */
export const cancelMySubscription = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { cancelSubscription } = await import("@/lib/billing/subscription.server");
    return cancelSubscription(context.userId);
  });

/** Atualização do cartão (novo token gerado pelo provedor no navegador). */
export const updateMyCard = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((input) =>
    z
      .object({
        cardTokenId: z.string().trim().min(8).max(200),
        paymentMethod: z.literal("credit_card"),
        brand: z.string().trim().max(40).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { updateCard } = await import("@/lib/billing/subscription.server");
    return updateCard(context.userId, data.cardTokenId, data.brand ?? null);
  });

/** Chave pública do provedor para tokenizar o cartão no navegador. */
export const getCardFormConfig = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async () => {
    const { providerPublicKey } = await import("@/lib/billing/mercadopago.server");
    return { publicKey: providerPublicKey() };
  });
