import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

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
  plan: "free" | "pro" | "pro_plus";
  daily: number;
  bonus: number;
  total: number;
  created_at: string | null;
  last_sign_in_at: string | null;
};

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { q?: string; plan?: "all" | "free" | "pro" | "pro_plus"; page?: number } | undefined) => ({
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
      const plan = (p?.plan === "pro_plus" ? "pro_plus" : p?.plan === "pro" ? "pro" : "free") as "free" | "pro" | "pro_plus";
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
  .middleware([requireVerifiedAuth])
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
      plan: (prof?.plan === "pro_plus" ? "pro_plus" : prof?.plan === "pro" ? "pro" : "free") as "free" | "pro" | "pro_plus",
      credits: cred ?? { daily_balance: 0, bonus_balance: 0, daily_reset_at: null, updated_at: null },
      ledger: ledger ?? [],
      actions: actions ?? [],
    };
  });

export const adminAdjustCredits = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; dailyDelta?: number; bonusDelta?: number; reason?: string; note?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Autoridade única: o ajuste passa pelo Credit Engine (lote + histórico auditável).
    const delta = Math.trunc(data.dailyDelta ?? 0) + Math.trunc(data.bonusDelta ?? 0);
    if (delta === 0) return { ok: true };
    const { error } = await supabaseAdmin.rpc("credit_admin_adjust" as never, {
      _admin_id: context.userId,
      _user_id: data.userId,
      _delta: delta,
      _reason: data.reason ?? "Ajuste administrativo",
      _metadata: { note: data.note ?? null } as never,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetBalance = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId: string; daily: number; bonus: number; reason?: string; note?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ensureWallet } = await import("@/lib/credit-engine/engine.server");
    const wallet = await ensureWallet(data.userId);
    const target = Math.max(0, Math.trunc(data.daily)) + Math.max(0, Math.trunc(data.bonus));
    const delta = target - wallet.total;
    if (delta === 0) return { ok: true };
    const { error } = await supabaseAdmin.rpc("credit_admin_adjust" as never, {
      _admin_id: context.userId,
      _user_id: data.userId,
      _delta: delta,
      _reason: data.reason ?? "Definição de saldo",
      _metadata: { note: data.note ?? null, target } as never,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminBulkAdjust = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userIds: string[]; dailyDelta?: number; bonusDelta?: number; reason?: string; note?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let ok = 0, fail = 0;
    for (const uid of data.userIds) {
      const bulkDelta = Math.trunc(data.dailyDelta ?? 0) + Math.trunc(data.bonusDelta ?? 0);
      const { error } = await supabaseAdmin.rpc("credit_admin_adjust" as never, {
        _admin_id: context.userId,
        _user_id: uid,
        _delta: bulkDelta,
        _reason: data.reason ?? "Ação em massa",
        _metadata: { note: data.note ?? null } as never,
      } as never);
      if (error) fail++; else ok++;
    }
    return { ok, fail };
  });

export const adminCreditMetrics = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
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


/* ══════════════ ECONOMIA DE CRÉDITOS — CONTROLE ADMINISTRATIVO ══════════════ */

export const adminListOperationTypes = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("credit_operation_types" as never)
      .select("code,name,description,category,cost,min_cost,max_cost,active,version,updated_at")
      .order("cost");
    return data ?? [];
  });

export const adminUpdateOperationType = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { code: string; cost?: number; active?: boolean; name?: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: Record<string, unknown> = {};
    if (typeof data.cost === "number") patch["cost"] = Math.max(0, Math.trunc(data.cost));
    if (typeof data.active === "boolean") patch["active"] = data.active;
    if (data.name) patch["name"] = data.name;
    if (!Object.keys(patch).length) return { ok: true };
    const { error } = await supabaseAdmin
      .from("credit_operation_types" as never)
      .update(patch as never)
      .eq("code", data.code);
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("nexora_credit_ledger").insert({
      user_id: context.userId,
      delta: 0,
      kind: "admin",
      entry_type: "ADMIN_ADJUSTMENT",
      description: `Custo/estado alterado: ${data.code}`,
      actor_id: context.userId,
      reason: "operation_type_update",
      metadata: patch as never,
    } as never);
    return { ok: true };
  });

export const adminUpsertCreditPackage = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    id?: string; name: string; credits: number; price_brl: number; sort_order?: number; active?: boolean;
  }) => d)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = {
      ...(data.id ? { id: data.id } : {}),
      name: data.name,
      credits: Math.max(1, Math.trunc(data.credits)),
      price_brl: Number(data.price_brl),
      sort_order: data.sort_order ?? 0,
      active: data.active ?? true,
    };
    const { error } = await supabaseAdmin
      .from("nexora_credit_packages")
      .upsert(row as never, { onConflict: "id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminCreditEngineMetrics = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: entries }, { data: ops }] = await Promise.all([
      supabaseAdmin
        .from("nexora_credit_ledger")
        .select("entry_type,delta,free_delta,purchased_delta")
        .limit(20000),
      supabaseAdmin
        .from("credit_operations" as never)
        .select("operation_code,cost,consumed_amount,released_amount,state")
        .limit(20000),
    ]);
    const byType: Record<string, number> = {};
    for (const e of (entries ?? []) as Array<{ entry_type: string | null; delta: number | null }>) {
      const k = e.entry_type ?? "LEGACY";
      byType[k] = (byType[k] ?? 0) + Math.abs(Number(e.delta ?? 0));
    }
    const operations = new Map<string, { code: string; count: number; consumed: number; released: number }>();
    let failures = 0;
    for (const o of (ops ?? []) as Array<{ operation_code: string; consumed_amount: number; released_amount: number; state: string }>) {
      const cur = operations.get(o.operation_code) ?? { code: o.operation_code, count: 0, consumed: 0, released: 0 };
      cur.count += 1;
      cur.consumed += Number(o.consumed_amount ?? 0);
      cur.released += Number(o.released_amount ?? 0);
      operations.set(o.operation_code, cur);
      if (o.state === "RELEASED" || o.state === "FAILED") failures += 1;
    }
    const list = [...operations.values()].sort((a, b) => b.consumed - a.consumed);
    const totalOps = (ops ?? []).length;
    return {
      byEntryType: byType,
      mostConsuming: list.slice(0, 10),
      mostUsed: [...list].sort((a, b) => b.count - a.count).slice(0, 10),
      totalOperations: totalOps,
      refundRate: totalOps ? Number((failures / totalOps).toFixed(4)) : 0,
    };
  });

export const adminReconcileCredits = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { userId?: string } | undefined) => ({ userId: d?.userId ?? null }))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc("credit_reconcile" as never, {
      _user_id: data.userId,
    } as never);
    if (error) throw new Error(error.message);
    return { report: JSON.stringify(result ?? {}) };
  });
