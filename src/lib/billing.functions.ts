import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

export type PublicPlan = {
  slug: "free" | "pro" | "pro_plus";
  name: string;
  priceCents: number;
  features: string[];
  limits: {
    credits: number;
    credit_period: "day" | "month";
    domains: number;
    priority: "normal" | "high" | "maximum";
    subtitle: string;
    domain_text: string;
    domain_description?: string;
  };
};

/** Catálogo oficial para a página de planos; preço e benefícios vêm do banco. */
export const getPlansCatalog = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("plans")
      .select("slug,name,price_cents,features,limits")
      .in("slug", ["free", "pro", "pro_plus"])
      .eq("status", "active")
      .order("price_cents");
    if (error) throw new Error("Não foi possível carregar os planos agora.");
    return (data ?? []).map((row) => ({
      slug: row.slug,
      name: row.name,
      priceCents: Number(row.price_cents),
      features: Array.isArray(row.features) ? row.features.map(String) : [],
      limits: (row.limits ?? {}) as PublicPlan["limits"],
    })) as PublicPlan[];
  });

/**
 * Server functions de billing/trial. O cliente só LÊ o estado — todos os
 * campos críticos são calculados e persistidos no servidor.
 */

/** Ativa (se elegível) e devolve o estado autoritativo do trial/assinatura. */
export const getMyBillingState = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { ensureTrial, getBillingState } = await import("@/lib/entitlements.server");
    const { canStartTrial } = await import("@/lib/billing-trial");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row } = await supabaseAdmin
      .from("profiles")
      .select("trial_used, trial_started_at, subscription_status")
      .eq("id", context.userId)
      .maybeSingle();

    if (canStartTrial(row as never)) return ensureTrial(context.userId);
    return getBillingState(context.userId);
  });

/** Verificação genérica de entitlement Pro (usada por recursos protegidos). */
export const checkProEntitlement = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { entitlement?: string }) => d ?? {})
  .handler(async ({ context, data }) => {
    const { getBillingState } = await import("@/lib/entitlements.server");
    const { hasEntitlement } = await import("@/lib/billing-trial");
    const state = await getBillingState(context.userId);
    const allowed = data.entitlement
      ? hasEntitlement(state, data.entitlement as never)
      : state.isPro;
    return { allowed, state };
  });

/** Histórico de auditoria do próprio usuário. */
export const getMyBillingEvents = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("billing_events")
      .select("id, event, plan_before, plan_after, trial_status, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return { events: data ?? [] };
  });
