/**
 * Núcleo puro do sistema de Trial Pro (14 dias).
 *
 * Este módulo NÃO acessa banco nem rede: recebe a linha do perfil e o
 * horário do servidor e devolve o estado de billing efetivo. É a mesma
 * lógica aplicada pelas funções SQL (`sync_billing_state`,
 * `nexora_effective_plan`), permitindo testes determinísticos.
 */

export const TRIAL_DAYS = 14;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const TRIAL_DURATION_MS = TRIAL_DAYS * DAY_MS;

export type TrialStatus = "none" | "active" | "expired" | "converted";
export type SubscriptionStatus = "none" | "active" | "canceled" | "past_due";
export type PlanSource = "free" | "trial" | "paid" | "owner";
export type Plan = "free" | "pro" | "pro_plus";

/** Estado bruto persistido no backend (fonte da verdade). */
export type BillingProfileRow = {
  plan?: string | null;
  plan_source?: string | null;
  trial_started_at?: string | null;
  trial_ends_at?: string | null;
  trial_status?: string | null;
  trial_used?: boolean | null;
  subscription_status?: string | null;
};

export type BillingState = {
  plan: Plan;
  planSource: PlanSource;
  trialStatus: TrialStatus;
  trialUsed: boolean;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  subscriptionStatus: SubscriptionStatus;
  isPro: boolean;
  isProPlus: boolean;
  isTrial: boolean;
  isPaid: boolean;
  trialExpired: boolean;
  msLeft: number;
  daysLeft: number;
  serverTime: string;
};

/** Entitlements liberados por plano — trial Pro herda exatamente o Pro. */
export const PRO_ENTITLEMENTS = [
  "unlimited_pages",
  "unlimited_projects",
  "unlimited_tasks",
  "unlimited_assistant",
  "custom_domain",
  "remove_branding",
  "premium_templates",
  "payments_center",
  "full_agenda",
  "priority_features",
  "api_keys",
] as const;

export type Entitlement = (typeof PRO_ENTITLEMENTS)[number];

function asTrialStatus(v: unknown): TrialStatus {
  return v === "active" || v === "expired" || v === "converted" ? v : "none";
}
function asSubStatus(v: unknown): SubscriptionStatus {
  return v === "active" || v === "canceled" || v === "past_due" ? v : "none";
}
function asPlanSource(v: unknown): PlanSource {
  return v === "trial" || v === "paid" || v === "owner" ? v : "free";
}
function ts(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : null;
}

/**
 * Resolve o estado efetivo. `nowMs` DEVE vir do servidor (Date.now() do
 * runtime server ou `now()` do Postgres) — nunca do navegador.
 */
export function computeBillingState(
  row: BillingProfileRow | null | undefined,
  nowMs: number,
  opts: { unlimited?: boolean } = {},
): BillingState {
  const trialStatusRaw = asTrialStatus(row?.trial_status);
  const subscriptionStatus = asSubStatus(row?.subscription_status);
  const trialEnds = ts(row?.trial_ends_at);
  const trialStarted = ts(row?.trial_started_at);

  const isPaid = subscriptionStatus === "active";
  const trialTimeLeft = trialEnds != null ? trialEnds - nowMs : 0;
  const trialActive = !isPaid && trialStatusRaw === "active" && trialEnds != null && trialTimeLeft > 0;

  let trialStatus: TrialStatus = trialStatusRaw;
  if (isPaid && trialStatusRaw === "active") trialStatus = "converted";
  else if (trialStatusRaw === "active" && !trialActive) trialStatus = "expired";

  const unlimited = opts.unlimited === true;
  const persistedPlan: Plan = row?.plan === "pro_plus" ? "pro_plus" : row?.plan === "pro" ? "pro" : "free";
  const isProPlus = isPaid && persistedPlan === "pro_plus";
  const isPro = unlimited || isPaid || trialActive;

  const planSource: PlanSource = unlimited
    ? "owner"
    : isPaid
      ? "paid"
      : trialActive
        ? "trial"
        : "free";

  return {
    plan: isProPlus ? "pro_plus" : isPro ? "pro" : "free",
    planSource,
    trialStatus,
    trialUsed: row?.trial_used === true || trialStarted != null,
    trialStartedAt: row?.trial_started_at ?? null,
    trialEndsAt: row?.trial_ends_at ?? null,
    subscriptionStatus,
    isPro,
    isProPlus,
    isTrial: trialActive,
    isPaid,
    trialExpired: trialStatus === "expired",
    msLeft: trialActive ? Math.max(0, trialTimeLeft) : 0,
    daysLeft: trialActive ? Math.max(0, Math.ceil(trialTimeLeft / DAY_MS)) : 0,
    serverTime: new Date(nowMs).toISOString(),
  };
}

/** Um trial Pro válido concede exatamente os mesmos entitlements do Pro pago. */
export function entitlementsFor(state: BillingState): Entitlement[] {
  return state.isPro ? [...PRO_ENTITLEMENTS] : [];
}

export function hasEntitlement(state: BillingState, entitlement: Entitlement): boolean {
  return state.isPro && (PRO_ENTITLEMENTS as readonly string[]).includes(entitlement);
}

/** Nível de urgência para a UI (não é autorização). */
export function trialUrgency(state: BillingState): "none" | "info" | "warning" | "critical" | "expired" {
  if (state.trialExpired && !state.isPro) return "expired";
  if (!state.isTrial) return "none";
  if (state.daysLeft <= 1) return "critical";
  if (state.daysLeft <= 3) return "warning";
  return "info";
}

/** Determina se um perfil ainda pode iniciar um trial (anti múltiplos trials). */
export function canStartTrial(row: BillingProfileRow | null | undefined): boolean {
  if (!row) return false;
  if (row.trial_used === true) return false;
  if (row.trial_started_at) return false;
  if (asSubStatus(row.subscription_status) === "active") return false;
  return true;
}
