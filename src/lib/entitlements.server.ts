/**
 * Camada CENTRAL de entitlements (server-only).
 *
 * Toda autorização Pro do sistema passa por aqui. O frontend nunca é fonte
 * de verdade: o estado é lido do Postgres e o tempo é o do servidor.
 */
import {
  computeBillingState,
  hasEntitlement,
  type BillingProfileRow,
  type BillingState,
  type Entitlement,
} from "./billing-trial";

const BILLING_COLUMNS =
  "plan, plan_source, trial_started_at, trial_ends_at, trial_status, trial_used, subscription_status";

export class ProAccessDeniedError extends Error {
  readonly code = "PRO_REQUIRED";
  readonly state: BillingState;
  constructor(state: BillingState) {
    super(
      state.trialExpired
        ? "Seu período Pro gratuito terminou. Assine o Plano Pro para continuar."
        : "Este recurso é exclusivo do Plano Pro.",
    );
    this.state = state;
  }
}

/**
 * Estado de billing autoritativo do usuário. Sincroniza (expira/converte)
 * no banco antes de responder — não depende de cron.
 */
export async function getBillingState(userId: string): Promise<BillingState> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Sincronização server-side: expira trial vencido e consolida assinatura paga.
  await supabaseAdmin.rpc("sync_billing_state" as never, { _user_id: userId } as never);

  const [{ data: row }, { data: unlimited }] = await Promise.all([
    supabaseAdmin.from("profiles").select(BILLING_COLUMNS).eq("id", userId).maybeSingle(),
    supabaseAdmin.rpc("nexora_is_unlimited" as never, { _user_id: userId } as never),
  ]);

  return computeBillingState(row as BillingProfileRow | null, Date.now(), {
    unlimited: unlimited === true,
  });
}

/** Garante o trial de 14 dias (idempotente e à prova de concorrência). */
export async function ensureTrial(userId: string): Promise<BillingState> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.rpc("start_pro_trial" as never, { _user_id: userId } as never);
  return getBillingState(userId);
}

/** Autorização Pro. Lança ProAccessDeniedError quando não houver direito. */
export async function requirePro(userId: string, entitlement?: Entitlement): Promise<BillingState> {
  const state = await getBillingState(userId);
  const ok = entitlement ? hasEntitlement(state, entitlement) : state.isPro;
  if (!ok) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc(
      "log_billing_event" as never,
      {
        _user_id: userId,
        _event: "pro_access_denied",
        _plan_before: state.plan,
        _plan_after: state.plan,
        _trial_status: state.trialStatus,
        _metadata: { entitlement: entitlement ?? "pro" },
      } as never,
    );
    throw new ProAccessDeniedError(state);
  }
  return state;
}

/** Marca assinatura paga ativa (conversão durante ou após o trial). */
export async function markSubscriptionActive(
  userId: string,
  plan: "pro" | "pro_plus" = "pro",
): Promise<BillingState> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("profiles")
    .update({ plan, plan_source: "paid", subscription_status: "active" })
    .eq("id", userId);
  return getBillingState(userId);
}

export type { BillingState, Entitlement };
