import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

async function ensureOwner(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "owner")
    .maybeSingle();
  if (!data) throw new Error("OWNER_ONLY");
}

export type OwnerUserRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  plan: "free" | "pro";
  daily: number;
  bonus: number;
  total: number;
  role: "owner" | "admin" | "user";
  created_at: string | null;
  last_sign_in_at: string | null;
};

export const ownerCheck = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "owner")
      .maybeSingle();
    return { isOwner: !!data };
  });

export const ownerMetrics = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Pull auth users (up to 1000 for metrics)
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const users = list?.users ?? [];
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const dayMs = 86400000;
    const weekAgo = new Date(now.getTime() - 7 * dayMs).toISOString();
    const monthAgo = new Date(now.getTime() - 30 * dayMs).toISOString();
    const sixMonthsAgo = new Date(now.getTime() - 180 * dayMs).toISOString();
    const yearAgo = new Date(now.getTime() - 365 * dayMs).toISOString();

    const total = users.length;
    const activeToday = users.filter((u) => (u.last_sign_in_at ?? "") >= startOfToday).length;
    const newToday = users.filter((u) => (u.created_at ?? "") >= startOfToday).length;
    const newWeek = users.filter((u) => (u.created_at ?? "") >= weekAgo).length;
    const newMonth = users.filter((u) => (u.created_at ?? "") >= monthAgo).length;
    const new6m = users.filter((u) => (u.created_at ?? "") >= sixMonthsAgo).length;
    const new12m = users.filter((u) => (u.created_at ?? "") >= yearAgo).length;

    const ids = users.map((u) => u.id);
    let pro = 0;
    let free = 0;
    if (ids.length) {
      const { data: profs } = await supabaseAdmin.from("profiles").select("id,plan").in("id", ids);
      const proSet = new Set((profs ?? []).filter((p) => p.plan === "pro").map((p) => p.id));
      pro = proSet.size;
      free = total - pro;
    }

    const { data: purchases } = await supabaseAdmin
      .from("nexora_credit_purchases")
      .select("amount,paid_at")
      .eq("status", "paid")
      .gte("paid_at", monthAgo);
    const monthlyRevenue = (purchases ?? []).reduce((s, r) => s + Number(r.amount ?? 0), 0);

    return { total, activeToday, newToday, newWeek, newMonth, new6m, new12m, pro, free, monthlyRevenue };
  });

export const ownerListUsers = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { q?: string; plan?: "all" | "free" | "pro"; role?: "all" | "owner" | "admin" | "user" } | undefined) => ({
    q: d?.q?.trim() ?? "",
    plan: d?.plan ?? "all",
    role: d?.role ?? "all",
  }))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const users = list?.users ?? [];
    const ids = users.map((u) => u.id);
    if (!ids.length) return { rows: [] as OwnerUserRow[] };

    const [{ data: profs }, { data: creds }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id,full_name,plan").in("id", ids),
      supabaseAdmin.from("nexora_credits").select("user_id,daily_balance,bonus_balance").in("user_id", ids),
      supabaseAdmin.from("user_roles").select("user_id,role").in("user_id", ids),
    ]);
    const profMap = new Map((profs ?? []).map((p) => [p.id as string, p]));
    const credMap = new Map((creds ?? []).map((c) => [c.user_id as string, c]));
    const roleMap = new Map<string, "owner" | "admin" | "user">();
    for (const r of roles ?? []) {
      const prev = roleMap.get(r.user_id as string);
      const cur = r.role as "owner" | "admin" | "user";
      // priority: owner > admin > user
      if (!prev || (prev === "user") || (prev === "admin" && cur === "owner")) roleMap.set(r.user_id as string, cur);
    }

    let rows: OwnerUserRow[] = users.map((u) => {
      const p = profMap.get(u.id) as { full_name: string | null; plan: string | null } | undefined;
      const c = credMap.get(u.id) as { daily_balance: number; bonus_balance: number } | undefined;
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
        role: roleMap.get(u.id) ?? "user",
        created_at: u.created_at ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
      };
    });

    const q = data.q.toLowerCase();
    if (q) {
      rows = rows.filter((r) =>
        r.id.toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (r.full_name ?? "").toLowerCase().includes(q),
      );
    }
    if (data.plan !== "all") rows = rows.filter((r) => r.plan === data.plan);
    if (data.role !== "all") rows = rows.filter((r) => r.role === data.role);
    rows.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    return { rows };
  });

export const ownerSetPlan = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; plan: "free" | "pro" }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ plan: data.plan, updated_at: new Date().toISOString() })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const ownerSetRole = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; role: "admin" | "user" }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    if (data.userId === context.userId) throw new Error("CANNOT_CHANGE_SELF");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Never touch owner role via this endpoint
    if (data.role === "admin") {
      await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: data.userId, role: "admin" as never })
        .then(() => undefined, () => undefined);
    } else {
      await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", "admin" as never);
    }
    return { ok: true };
  });

export const ownerAdjustCredits = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; dailyDelta?: number; bonusDelta?: number; reason?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("nexora_admin_adjust" as never, {
      _admin_id: context.userId,
      _user_id: data.userId,
      _daily_delta: Math.trunc(data.dailyDelta ?? 0),
      _bonus_delta: Math.trunc(data.bonusDelta ?? 0),
      _reason: data.reason ?? "Ajuste pelo Dono",
      _note: null,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
