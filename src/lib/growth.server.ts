/**
 * Nexora Growth Intelligence — cálculo autoritativo de métricas de crescimento.
 * Server-only: usa o cliente admin para agregar perfis e visitas anônimas.
 */

import { computeBillingState } from "@/lib/billing-trial";

const DAY_MS = 24 * 60 * 60 * 1000;

export type GrowthWindow = {
  key: "1d" | "7d" | "14d" | "30d" | "all";
  label: string;
  signups: number;
  /** Variação percentual vs. janela anterior de mesmo tamanho (null quando N/A). */
  changePct: number | null;
};

export type TrialUserRow = {
  userId: string;
  name: string | null;
  daysLeft: number;
  trialEndsAt: string | null;
};

export type GrowthUserRow = {
  userId: string;
  name: string | null;
  email: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  plan: "pro" | "free";
  planSource: string;
  subscriptionStatus: string;
  isTrial: boolean;
  trialDaysLeft: number | null;
  trialEndsAt: string | null;
  roles: string[];
  roleLabel: "Dono" | "Administrador" | "Admin afiliados" | "Usuário";
};

export type GrowthStats = {
  serverTime: string;
  totalUsers: number;
  signupsToday: number;
  activeNow: number;
  activeToday: number;
  active7d: number;
  retention7dPct: number;
  paidConversionPct: number;
  windows: GrowthWindow[];
  plans: { pro: number; free: number; trial: number; paid: number; owner: number };
  visitors: { total: number; today: number; converted: number; notRegistered: number; conversionPct: number };
  dailySeries: Array<{ date: string; signups: number; visitors: number }>;
  trialUsers: TrialUserRow[];
  users: GrowthUserRow[];
  revenue: { total: number; today: number; last30d: number; currency: string; payments: number; lastPaidAt: string | null };
};

type ProfileRow = {
  id: string;
  full_name: string | null;
  created_at: string;
  last_seen_at: string | null;
  plan: string;
  plan_source: string;
  subscription_status: string;
  trial_status: string;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  trial_used: boolean;
};

type RevenueRow = { amount: number | string; currency: string; paid_at: string };

type VisitRow = { first_seen_at: string; converted_user_id: string | null };

function dayKey(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

function countSince(dates: number[], from: number, to: number): number {
  return dates.filter((t) => t >= from && t < to).length;
}

export async function buildGrowthStats(): Promise<GrowthStats> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = Date.now();

  const [{ data: profiles }, { data: visits }, { data: roleRows }, { data: revenues }] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select(
        "id, full_name, created_at, last_seen_at, plan, plan_source, subscription_status, trial_status, trial_started_at, trial_ends_at, trial_used",
      )
      .order("created_at", { ascending: true })
      .limit(50000),
    supabaseAdmin
      .from("nexora_site_visits")
      .select("first_seen_at, converted_user_id")
      .limit(200000),
    supabaseAdmin.from("user_roles").select("user_id, role").limit(50000),
    supabaseAdmin
      .from("nexora_revenue_events")
      .select("amount, currency, paid_at")
      .eq("status", "approved")
      .eq("kind", "subscription")
      .order("paid_at", { ascending: false })
      .limit(100000),
  ]);

  const rows = (profiles ?? []) as ProfileRow[];
  const visitRows = (visits ?? []) as VisitRow[];
  const revenueRows = (revenues ?? []) as RevenueRow[];

  const rolesByUser = new Map<string, string[]>();
  for (const rr of (roleRows ?? []) as Array<{ user_id: string; role: string }>) {
    const list = rolesByUser.get(rr.user_id) ?? [];
    list.push(rr.role);
    rolesByUser.set(rr.user_id, list);
  }

  const emailByUser = new Map<string, string>();
  try {
    const { data: authList } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of authList?.users ?? []) if (u.email) emailByUser.set(u.id, u.email);
  } catch {
    /* emails opcionais */
  }

  const createdAt = rows.map((r) => new Date(r.created_at).getTime());
  const startOfToday = new Date(new Date(now).toISOString().slice(0, 10) + "T00:00:00.000Z").getTime();

  const windowDefs: Array<{ key: GrowthWindow["key"]; label: string; days: number | null }> = [
    { key: "1d", label: "1 dia", days: 1 },
    { key: "7d", label: "7 dias", days: 7 },
    { key: "14d", label: "14 dias", days: 14 },
    { key: "30d", label: "30 dias", days: 30 },
    { key: "all", label: "Todo o período", days: null },
  ];

  const windows: GrowthWindow[] = windowDefs.map((w) => {
    if (w.days == null) {
      return { key: w.key, label: w.label, signups: rows.length, changePct: null };
    }
    const span = w.days * DAY_MS;
    const current = countSince(createdAt, now - span, now + 1);
    const previous = countSince(createdAt, now - 2 * span, now - span);
    const changePct = previous > 0 ? ((current - previous) / previous) * 100 : current > 0 ? 100 : null;
    return { key: w.key, label: w.label, signups: current, changePct };
  });

  const plans = { pro: 0, free: 0, trial: 0, paid: 0, owner: 0 };
  const trialUsers: TrialUserRow[] = [];

  for (const r of rows) {
    const state = computeBillingState(r, now, { unlimited: r.plan_source === "owner" });
    if (state.planSource === "owner") plans.owner += 1;
    if (state.isPro) plans.pro += 1;
    else plans.free += 1;
    if (state.isTrial) {
      plans.trial += 1;
      trialUsers.push({
        userId: r.id,
        name: r.full_name,
        daysLeft: state.daysLeft,
        trialEndsAt: state.trialEndsAt,
      });
    }
    if (state.isPaid) plans.paid += 1;
  }
  trialUsers.sort((a, b) => a.daysLeft - b.daysLeft);

  const seen = rows
    .map((r) => (r.last_seen_at ? new Date(r.last_seen_at).getTime() : null))
    .filter((t): t is number => t != null);
  const activeNow = seen.filter((t) => now - t <= 5 * 60 * 1000).length;
  const activeToday = seen.filter((t) => t >= startOfToday).length;
  const active7d = seen.filter((t) => now - t <= 7 * DAY_MS).length;
  const retention7dPct = rows.length > 0 ? (active7d / rows.length) * 100 : 0;
  const paidConversionPct = rows.length > 0 ? (plans.paid / rows.length) * 100 : 0;
  const users: GrowthUserRow[] = [...rows]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((r) => {
      const state = computeBillingState(r, now, { unlimited: r.plan_source === "owner" });
      const roles = rolesByUser.get(r.id) ?? [];
      const roleLabel: GrowthUserRow["roleLabel"] =
        roles.includes("owner") || state.planSource === "owner"
          ? "Dono"
          : roles.includes("admin")
            ? "Administrador"
            : roles.includes("admin_affiliate")
              ? "Admin afiliados"
              : "Usuário";
      return {
        userId: r.id,
        name: r.full_name,
        email: emailByUser.get(r.id) ?? null,
        createdAt: r.created_at,
        lastSeenAt: r.last_seen_at,
        plan: state.isPro ? ("pro" as const) : ("free" as const),
        planSource: state.planSource,
        subscriptionStatus: r.subscription_status,
        isTrial: state.isTrial,
        trialDaysLeft: state.isTrial ? state.daysLeft : null,
        trialEndsAt: state.trialEndsAt,
        roles,
        roleLabel,
      };
    });

  const visitorsToday = visitRows.filter((v) => new Date(v.first_seen_at).getTime() >= startOfToday).length;
  const converted = visitRows.filter((v) => v.converted_user_id != null).length;
  const visitorsTotal = visitRows.length;

  // Série diária dos últimos 30 dias (cadastros x visitantes).
  const dailyMap = new Map<string, { date: string; signups: number; visitors: number }>();
  for (let i = 29; i >= 0; i--) {
    const key = new Date(startOfToday - i * DAY_MS).toISOString().slice(0, 10);
    dailyMap.set(key, { date: key, signups: 0, visitors: 0 });
  }
  for (const r of rows) {
    const entry = dailyMap.get(dayKey(r.created_at));
    if (entry) entry.signups += 1;
  }
  for (const v of visitRows) {
    const entry = dailyMap.get(dayKey(v.first_seen_at));
    if (entry) entry.visitors += 1;
  }

  return {
    serverTime: new Date(now).toISOString(),
    totalUsers: rows.length,
    signupsToday: createdAt.filter((t) => t >= startOfToday).length,
    activeNow,
    activeToday,
    active7d,
    retention7dPct,
    paidConversionPct,
    windows,
    plans,
    visitors: {
      total: visitorsTotal,
      today: visitorsToday,
      converted,
      notRegistered: Math.max(0, visitorsTotal - converted),
      conversionPct: visitorsTotal > 0 ? (converted / visitorsTotal) * 100 : 0,
    },
    dailySeries: Array.from(dailyMap.values()),
    revenue: (() => {
      const parsed = revenueRows.map((r) => ({ v: Number(r.amount) || 0, t: new Date(r.paid_at).getTime(), c: r.currency }));
      return {
        total: parsed.reduce((a, b) => a + b.v, 0),
        today: parsed.filter((r) => r.t >= startOfToday).reduce((a, b) => a + b.v, 0),
        last30d: parsed.filter((r) => now - r.t <= 30 * DAY_MS).reduce((a, b) => a + b.v, 0),
        currency: parsed[0]?.c ?? "BRL",
        payments: parsed.length,
        lastPaidAt: revenueRows[0]?.paid_at ?? null,
      };
    })(),
    trialUsers: trialUsers.slice(0, 100),
    users,
  };
}
