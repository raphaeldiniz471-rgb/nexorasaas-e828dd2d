import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function ensureAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!data) throw new Error("NEXORA_NOT_ADMIN");
}

export type AdminUserRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  plan: "free" | "pro";
  daily: number;
  bonus: number;
  total: number;
  created_at: string | null;
  last_sign_in_at: string | null;
};

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q?: string; plan?: "all" | "free" | "pro"; page?: number } | undefined) => ({
    q: d?.q?.trim() ?? "",
    plan: d?.plan ?? "all",
    page: Math.max(1, d?.page ?? 1),
  }))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Pull a window of auth users (email + last_sign_in)
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: data.page, perPage: 200 });
    const users = list?.users ?? [];
    const ids = users.map((u) => u.id);
    if (!ids.length) return { rows: [] as AdminUserRow[], total: 0 };

    const [{ data: profs }, { data: creds }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id,full_name,plan").in("id", ids),
      supabaseAdmin.from("nexora_credits").select("user_id,daily_balance,bonus_balance").in("user_id", ids),
    ]);
    const profMap = new Map((profs ?? []).map((p) => [p.id as string, p as { id: string; full_name: string | null; plan: string | null }]));
    const credMap = new Map((creds ?? []).map((c) => [c.user_id as string, c as { user_id: string; daily_balance: number; bonus_balance: number }]));

    const q = data.q.toLowerCase();
    let rows: AdminUserRow[] = users.map((u) => {
      const p = profMap.get(u.id);
      const c = credMap.get(u.id);
      const plan = (p?.plan === "pro" ? "pro" : "free") as "free" | "pro";
      const daily = c?.daily_balance ?? 0;
      const bonus = c?.bonus_balance ?? 0;
      return {
        id: u.id,
        email: u.email ?? null,
        full_name: p?.full_name ?? null,
        plan,
        daily,
        bonus,
        total: daily + bonus,
        created_at: u.created_at ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
      };
    });
    if (q) {
      rows = rows.filter((r) =>
        r.id.toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (r.full_name ?? "").toLowerCase().includes(q),
      );
    }
    if (data.plan !== "all") rows = rows.filter((r) => r.plan === data.plan);
    return { rows, total: rows.length };
  });

export const adminGetUserDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: u }, { data: prof }, { data: cred }, { data: ledger }, { data: actions }] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(data.userId),
      supabaseAdmin.from("profiles").select("full_name,plan").eq("id", data.userId).maybeSingle(),
      supabaseAdmin.from("nexora_credits").select("daily_balance,bonus_balance,daily_reset_at,updated_at").eq("user_id", data.userId).maybeSingle(),
      supabaseAdmin.from("nexora_credit_ledger").select("id,delta,kind,description,created_at").eq("user_id", data.userId).order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("nexora_admin_actions").select("id,admin_id,action,daily_delta,bonus_delta,daily_after,bonus_after,reason,note,created_at").eq("target_user_id", data.userId).order("created_at", { ascending: false }).limit(50),
    ]);
    return {
      id: data.userId,
      email: u?.user?.email ?? null,
      full_name: prof?.full_name ?? null,
      plan: (prof?.plan === "pro" ? "pro" : "free") as "free" | "pro",
      credits: cred ?? { daily_balance: 0, bonus_balance: 0, daily_reset_at: null, updated_at: null },
      ledger: ledger ?? [],
      actions: actions ?? [],
    };
  });

export const adminAdjustCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; dailyDelta?: number; bonusDelta?: number; reason?: string; note?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("nexora_admin_adjust" as never, {
      _admin_id: context.userId,
      _user_id: data.userId,
      _daily_delta: Math.trunc(data.dailyDelta ?? 0),
      _bonus_delta: Math.trunc(data.bonusDelta ?? 0),
      _reason: data.reason ?? null,
      _note: data.note ?? null,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; daily: number; bonus: number; reason?: string; note?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("nexora_admin_set_balance" as never, {
      _admin_id: context.userId,
      _user_id: data.userId,
      _daily: Math.max(0, Math.trunc(data.daily)),
      _bonus: Math.max(0, Math.trunc(data.bonus)),
      _reason: data.reason ?? null,
      _note: data.note ?? null,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminBulkAdjust = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userIds: string[]; dailyDelta?: number; bonusDelta?: number; reason?: string; note?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let ok = 0, fail = 0;
    for (const uid of data.userIds) {
      const { error } = await supabaseAdmin.rpc("nexora_admin_adjust" as never, {
        _admin_id: context.userId,
        _user_id: uid,
        _daily_delta: Math.trunc(data.dailyDelta ?? 0),
        _bonus_delta: Math.trunc(data.bonusDelta ?? 0),
        _reason: data.reason ?? "Ação em massa",
        _note: data.note ?? null,
      } as never);
      if (error) fail++; else ok++;
    }
    return { ok, fail };
  });

export const adminCreditMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: distributed }, { data: consumed }, { data: purchases }, { data: top }] = await Promise.all([
      supabaseAdmin.from("nexora_credit_ledger").select("delta").gt("delta", 0),
      supabaseAdmin.from("nexora_credit_ledger").select("delta").lt("delta", 0),
      supabaseAdmin.from("nexora_credit_purchases").select("credits,amount").eq("status", "paid"),
      supabaseAdmin.from("nexora_credits").select("user_id,daily_balance,bonus_balance").order("bonus_balance", { ascending: false }).limit(10),
    ]);
    const distributedSum = (distributed ?? []).reduce((s, r) => s + (r.delta ?? 0), 0);
    const consumedSum = (consumed ?? []).reduce((s, r) => s + Math.abs(r.delta ?? 0), 0);
    const purchasedCredits = (purchases ?? []).reduce((s, r) => s + (r.credits ?? 0), 0);
    const revenue = (purchases ?? []).reduce((s, r) => s + Number(r.amount ?? 0), 0);
    return { distributed: distributedSum, consumed: consumedSum, purchasedCredits, revenue, topUsers: top ?? [] };
  });
