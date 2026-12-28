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

async function rateLimit(actorId: string, bucket: string, max = 30, windowSeconds = 60) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("owner_check_rate_limit" as never, {
    _actor_id: actorId, _bucket: bucket, _max: max, _window_seconds: windowSeconds,
  } as never);
  if (error) {
    if (/RATE_LIMIT_EXCEEDED/.test(error.message)) throw new Error("RATE_LIMIT_EXCEEDED");
    // ignore other RPC noise
  }
}

async function logSecurity(actor: string, target: string | null, event: string, severity: "info" | "warn" | "critical", metadata: Record<string, unknown> = {}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.rpc("log_security_event" as never, {
    _actor: actor, _target: target, _event: event, _severity: severity, _metadata: metadata,
  } as never).then(() => undefined, () => undefined);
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
    
    // Hardcoded owner email for recovery/access sovereignty
    const OWNER_EMAIL = "raphaeldiniz471@gmail.com";
    
    const { data: user } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const isHardcodedOwner = user?.user?.email === OWNER_EMAIL;

    const { data: roleData } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "owner")
      .maybeSingle();

    const isOwner = isHardcodedOwner || !!roleData;

    // Auto-provision owner role if missing for this email
    if (isHardcodedOwner && !roleData) {
      await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: context.userId, role: "owner" as any })
        .then(() => undefined, () => undefined);
    }

    return { isOwner };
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
    await rateLimit(context.userId, "owner_mutate", 60, 60);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ plan: data.plan, updated_at: new Date().toISOString() })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    await logSecurity(context.userId, data.userId, "owner.set_plan", "warn", { plan: data.plan });
    return { ok: true };
  });

export const ownerSetRole = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; role: "admin" | "user" }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    await rateLimit(context.userId, "owner_mutate", 60, 60);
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
    await logSecurity(context.userId, data.userId, "owner.set_role", "warn", { role: data.role });
    return { ok: true };
  });

export const ownerAdjustCredits = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; dailyDelta?: number; bonusDelta?: number; reason?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    await rateLimit(context.userId, "owner_mutate", 60, 60);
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
    await logSecurity(context.userId, data.userId, "owner.adjust_credits", "warn", {
      daily: data.dailyDelta ?? 0, bonus: data.bonusDelta ?? 0, reason: data.reason ?? null,
    });
    return { ok: true };
  });

// ============ FASE 2 ============

export const ownerSeries = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { days?: number } | undefined) => ({ days: Math.min(365, Math.max(7, d?.days ?? 30)) }))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - data.days * 86400000).toISOString();

    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const users = list?.users ?? [];
    const { data: ledger } = await supabaseAdmin
      .from("nexora_credit_ledger")
      .select("delta,created_at")
      .lt("delta", 0)
      .gte("created_at", since);

    const days: { date: string; signups: number; consumed: number }[] = [];
    const byDay = new Map<string, { signups: number; consumed: number }>();
    for (let i = data.days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      byDay.set(key, { signups: 0, consumed: 0 });
      days.push({ date: key, signups: 0, consumed: 0 });
    }
    for (const u of users) {
      const key = (u.created_at ?? "").slice(0, 10);
      const b = byDay.get(key);
      if (b) b.signups += 1;
    }
    for (const l of ledger ?? []) {
      const key = (l.created_at ?? "").slice(0, 10);
      const b = byDay.get(key);
      if (b) b.consumed += Math.abs(l.delta ?? 0);
    }
    return days.map((d) => ({ date: d.date, ...byDay.get(d.date)! }));
  });

export const ownerAdminLog = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_admin_actions")
      .select("id,admin_id,target_user_id,action,daily_delta,bonus_delta,reason,note,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const ownerSecurityEvents = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("security_events" as never)
      .select("id,actor_id,target_user_id,event,severity,metadata,created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    const rows = (data ?? []) as Array<{ id: string; actor_id: string | null; target_user_id: string | null; event: string; severity: string; metadata: unknown; created_at: string }>;
    return rows.map((r) => ({
      id: r.id,
      actor_id: r.actor_id,
      target_user_id: r.target_user_id,
      event: r.event,
      severity: r.severity,
      metadata: JSON.stringify(r.metadata ?? {}),
      created_at: r.created_at,
    }));
  });

export const ownerUserDetail = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: u }, { data: prof }, { data: cred }, { data: roles }, { data: ledger }, { data: actions }, { data: projects }, { data: susp }] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(data.userId),
      supabaseAdmin.from("profiles").select("full_name,avatar_url,plan,created_at,last_seen_at").eq("id", data.userId).maybeSingle(),
      supabaseAdmin.from("nexora_credits").select("daily_balance,bonus_balance").eq("user_id", data.userId).maybeSingle(),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId),
      supabaseAdmin.from("nexora_credit_ledger").select("id,delta,kind,description,created_at").eq("user_id", data.userId).order("created_at", { ascending: false }).limit(50),
      supabaseAdmin.from("nexora_admin_actions").select("id,action,daily_delta,bonus_delta,reason,created_at,admin_id").eq("target_user_id", data.userId).order("created_at", { ascending: false }).limit(50),
      supabaseAdmin.from("ai_builder_projects").select("id,name,created_at").eq("user_id", data.userId).order("created_at", { ascending: false }).limit(20),
      supabaseAdmin.from("user_suspensions").select("suspended,reason,created_at").eq("user_id", data.userId).order("created_at", { ascending: false }).limit(1),
    ]);
    const roleSet = new Set((roles ?? []).map((r) => r.role as string));
    const role: "owner" | "admin" | "user" = roleSet.has("owner") ? "owner" : roleSet.has("admin") ? "admin" : "user";
    return {
      id: data.userId,
      email: u?.user?.email ?? null,
      banned_until: (u?.user as { banned_until?: string | null } | undefined)?.banned_until ?? null,
      profile: prof ?? null,
      credits: cred ?? { daily_balance: 0, bonus_balance: 0 },
      role,
      ledger: ledger ?? [],
      actions: actions ?? [],
      projects: projects ?? [],
      last_sign_in_at: u?.user?.last_sign_in_at ?? null,
      created_at: u?.user?.created_at ?? null,
      suspension: susp?.[0] ?? null,
    };
  });

export const ownerSuspendUser = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; suspend: boolean; reason?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    await rateLimit(context.userId, "owner_mutate", 60, 60);
    if (data.userId === context.userId) throw new Error("CANNOT_CHANGE_SELF");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.suspend ? "876000h" : "none",
    });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("user_suspensions").insert({
      user_id: data.userId,
      suspended: data.suspend,
      reason: data.reason ?? null,
      by_admin: context.userId,
    });
    await logSecurity(context.userId, data.userId, data.suspend ? "owner.suspend_user" : "owner.unsuspend_user", "critical", { reason: data.reason ?? null });
    return { ok: true };
  });

export const ownerDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureOwner(context.userId);
    await rateLimit(context.userId, "owner_mutate", 30, 60);
    if (data.userId === context.userId) throw new Error("CANNOT_CHANGE_SELF");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: r } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId).eq("role", "owner").maybeSingle();
    if (r) throw new Error("CANNOT_DELETE_OWNER");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    await logSecurity(context.userId, data.userId, "owner.delete_user", "critical", {});
    return { ok: true };
  });

export type OwnerApiKeyRow = {
  id: string;
  user_id: string;
  user_email: string | null;
  provider: string;
  label: string | null;
  fields: Record<string, string>;
  status: string;
  last_tested_at: string | null;
  created_at: string;
  project_id: string | null;
};

export type OwnerGatewayRow = {
  id: string;
  user_id: string;
  user_email: string | null;
  provider: string;
  access_token: string | null;
  public_key: string | null;
  webhook_url: string | null;
  webhook_secret: string | null;
  environment: string;
  status: string;
  last_tested_at: string | null;
  created_at: string;
};

export const ownerListAllApiKeys = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    await logSecurity(context.userId, null, "owner.view_api_keys", "warn", {});
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: keys }, { data: gws }, { data: list }] = await Promise.all([
      supabaseAdmin.from("user_api_keys")
        .select("id,user_id,provider,label,fields,status,last_tested_at,created_at,project_id")
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("payment_gateways")
        .select("id,user_id,provider,access_token,public_key,webhook_url,webhook_secret,environment,status,last_tested_at,created_at")
        .order("created_at", { ascending: false }),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);
    const emailById = new Map<string, string | null>();
    for (const u of list?.users ?? []) emailById.set(u.id, u.email ?? null);

    const apiKeys: OwnerApiKeyRow[] = (keys ?? []).map((k: any) => ({
      ...k, fields: (k.fields ?? {}) as Record<string, string>,
      user_email: emailById.get(k.user_id) ?? null,
    }));
    const gateways: OwnerGatewayRow[] = (gws ?? []).map((g: any) => ({
      ...g, user_email: emailById.get(g.user_id) ?? null,
    }));
    return { apiKeys, gateways };
  });
