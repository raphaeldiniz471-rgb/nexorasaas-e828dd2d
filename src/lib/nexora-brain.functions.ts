import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { SUB_BRAINS } from "@/lib/sub-brains-catalog";
import { z } from "zod";

const VALID_CATEGORIES = new Set<string>(["global", ...SUB_BRAINS.map((b) => `brain:${b.id}`)]);


async function ensureOwner(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "owner").maybeSingle();
  if (!data) throw new Error("OWNER_ONLY");
}

async function logHistory(actorId: string, event: string, title: string, description?: string, metadata: Record<string, unknown> = {}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("nexora_brain_history").insert({
    event, title, description: description ?? null, metadata: metadata as never, actor_id: actorId,
  });
}

export const brainOverview = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [patterns, rules, modules, jobs, calls24h] = await Promise.all([
      supabaseAdmin.from("system_learning_patterns").select("id, success_count, fail_count, weight", { count: "exact", head: false }),
      supabaseAdmin.from("nexora_brain_rules").select("id, active", { count: "exact", head: false }),
      supabaseAdmin.from("nexora_health_modules").select("key, status", { count: "exact", head: false }),
      supabaseAdmin.from("nexora_creative_jobs").select("id, status", { count: "exact", head: false }),
      supabaseAdmin.from("ai_gateway_calls").select("id, status, latency_ms, cost_credits, created_at").gte("created_at", new Date(Date.now() - 86400000).toISOString()),
    ]);
    const p = patterns.data ?? [];
    const totalSuccess = p.reduce((s, r: any) => s + (r.success_count ?? 0), 0);
    const totalFail = p.reduce((s, r: any) => s + (r.fail_count ?? 0), 0);
    const avgWeight = p.length ? p.reduce((s, r: any) => s + Number(r.weight ?? 0), 0) / p.length : 0;
    const c = calls24h.data ?? [];
    const okCalls = c.filter((x: any) => x.status === "success" || x.status === "ok").length;
    const health = c.length ? Math.round((okCalls / c.length) * 100) : 100;
    const avgLatency = c.length ? Math.round(c.reduce((s, x: any) => s + (x.latency_ms ?? 0), 0) / c.length) : 0;
    const cost24h = c.reduce((s, x: any) => s + Number(x.cost_credits ?? 0), 0);
    return {
      learnings: p.length,
      totalSuccess, totalFail, avgWeight: Number(avgWeight.toFixed(2)),
      activeRules: (rules.data ?? []).filter((r: any) => r.active).length,
      totalRules: rules.data?.length ?? 0,
      modules: modules.data?.length ?? 0,
      modulesOk: (modules.data ?? []).filter((m: any) => m.status === "ok" || m.status === "healthy").length,
      jobs: jobs.data?.length ?? 0,
      jobsProcessing: (jobs.data ?? []).filter((j: any) => j.status === "processing" || j.status === "pending").length,
      calls24h: c.length, health, avgLatency, cost24h: Number(cost24h.toFixed(2)),
    };
  });

export const brainMemory = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("system_learning_patterns")
      .select("id, category, pattern, kind, success_count, fail_count, weight, updated_at")
      .order("weight", { ascending: false })
      .limit(200);
    return data ?? [];
  });

export const brainRulesList = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("nexora_brain_rules").select("*").order("priority", { ascending: false }).order("created_at", { ascending: false });
    return data ?? [];
  });

export const brainRuleCreate = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({
    category: z.string().refine((c) => VALID_CATEGORIES.has(c), { message: "INVALID_BRAIN_CATEGORY" }),
    title: z.string().min(1).max(200),
    content: z.string().min(1).max(4000),
    priority: z.number().int().min(0).max(100).default(0),
    scope: z.enum(["global", "area"]).default("global"),
    enforcement: z.enum(["block", "warn", "log"]).default("block"),
    keywords: z.array(z.string().min(1).max(80)).max(30).default([]),
  }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // scope: "global" grava 'global'; "area" grava o próprio nome da categoria
    const scopeValue = data.scope === "global" ? "global" : data.category;
    const { data: row, error } = await supabaseAdmin.from("nexora_brain_rules").insert({
      category: data.category, title: data.title, content: data.content, priority: data.priority,
      scope: scopeValue, enforcement: data.enforcement, keywords: data.keywords,
      created_by: context.userId,
    } as never).select("*").single();
    if (error) throw new Error(error.message);
    await logHistory(context.userId, "rule_added", data.title, data.content.slice(0, 200), { rule_id: row.id, category: data.category, scope: scopeValue, enforcement: data.enforcement });
    return row;
  });

export const brainRuleViolations = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_rule_violations" as never)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });


export const brainRuleToggle = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), active: z.boolean() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("nexora_brain_rules").update({ active: data.active }).eq("id", data.id).select("title").single();
    if (error) throw new Error(error.message);
    await logHistory(context.userId, data.active ? "rule_enabled" : "rule_disabled", row.title);
    return { ok: true };
  });

export const brainRuleDelete = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("nexora_brain_rules").select("title").eq("id", data.id).maybeSingle();
    const { error } = await supabaseAdmin.from("nexora_brain_rules").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await logHistory(context.userId, "rule_deleted", row?.title ?? "Regra removida");
    return { ok: true };
  });

export const brainAIMonitor = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: toggles }, { data: calls }] = await Promise.all([
      supabaseAdmin.from("nexora_brain_ai_toggles").select("*").order("provider"),
      supabaseAdmin.from("ai_gateway_calls").select("provider, model, status, latency_ms, cost_credits, created_at")
        .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString()).limit(2000),
    ]);
    const byProv: Record<string, { provider: string; calls: number; fails: number; latency: number; cost: number }> = {};
    for (const c of calls ?? []) {
      const k = (c as any).provider ?? "desconhecido";
      byProv[k] ??= { provider: k, calls: 0, fails: 0, latency: 0, cost: 0 };
      byProv[k].calls += 1;
      if ((c as any).status && (c as any).status !== "success" && (c as any).status !== "ok") byProv[k].fails += 1;
      byProv[k].latency += Number((c as any).latency_ms ?? 0);
      byProv[k].cost += Number((c as any).cost_credits ?? 0);
    }
    const stats = Object.values(byProv).map((s) => ({
      ...s, avgLatency: s.calls ? Math.round(s.latency / s.calls) : 0, cost: Number(s.cost.toFixed(2)),
    }));
    return { toggles: toggles ?? [], stats };
  });

export const brainAIToggle = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => z.object({ provider: z.string().min(1).max(40), enabled: z.boolean() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("nexora_brain_ai_toggles").upsert({
      provider: data.provider, enabled: data.enabled, updated_by: context.userId, updated_at: new Date().toISOString(),
    });
    await logHistory(context.userId, data.enabled ? "ai_enabled" : "ai_disabled", `Provedor ${data.provider}`);
    return { ok: true };
  });

export const brainHistory = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("nexora_brain_history").select("*").order("created_at", { ascending: false }).limit(100);
    return data ?? [];
  });

export const brainLiveFlow = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const [{ data: calls }, { data: jobs }, { data: modules }, { data: toggles }] = await Promise.all([
      supabaseAdmin
        .from("ai_gateway_calls")
        .select("id, provider, model, status, latency_ms, cost_credits, task_type, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(40),
      supabaseAdmin
        .from("nexora_creative_jobs")
        .select("id, status, created_at")
        .order("created_at", { ascending: false })
        .limit(10),
      supabaseAdmin.from("nexora_health_modules").select("key, name, status"),
      supabaseAdmin.from("nexora_brain_ai_toggles").select("provider, enabled"),
    ]);
    const c = calls ?? [];
    const perProvider: Record<string, { provider: string; calls: number; fails: number; latency: number; enabled: boolean }> = {};
    for (const t of toggles ?? []) {
      perProvider[(t as any).provider] = { provider: (t as any).provider, calls: 0, fails: 0, latency: 0, enabled: (t as any).enabled };
    }
    for (const r of c) {
      const p = (r as any).provider ?? "desconhecido";
      perProvider[p] ??= { provider: p, calls: 0, fails: 0, latency: 0, enabled: true };
      perProvider[p].calls += 1;
      if ((r as any).status && (r as any).status !== "success" && (r as any).status !== "ok") perProvider[p].fails += 1;
      perProvider[p].latency += Number((r as any).latency_ms ?? 0);
    }
    const providers = Object.values(perProvider).map((p) => ({
      ...p, avgLatency: p.calls ? Math.round(p.latency / p.calls) : 0,
    }));
    return {
      now: Date.now(),
      calls: c,
      jobs: jobs ?? [],
      modules: modules ?? [],
      providers,
    };
  });

/* ═══════ Biblioteca Oficial de Nichos (viewer read-only) ═══════ */
export const nicheLibraryList = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.userId);
    const { NICHE_LIBRARY, NICHE_CATEGORY_LABELS, listNichesByCategory } =
      await import("@/lib/niche-library.server");
    const { auditNicheLibraryPack } = await import("@/lib/niche-library-auditor");
    const byCat = listNichesByCategory();
    const audits = Object.fromEntries(
      NICHE_LIBRARY.map((n) => [n.key, auditNicheLibraryPack(n)]),
    );
    let complete = 0;
    for (const a of Object.values(audits)) if (a.complete) complete += 1;
    return {
      total: NICHE_LIBRARY.length,
      completeCount: complete,
      categories: NICHE_CATEGORY_LABELS,
      byCategory: Object.fromEntries(
        Object.entries(byCat).map(([k, arr]) => [
          k,
          arr.map((n) => ({
            key: n.key,
            label: n.label,
            category: n.category ?? "outros",
            score: audits[n.key]?.score ?? 0,
            complete: audits[n.key]?.complete ?? false,
          })),
        ]),
      ),
      niches: NICHE_LIBRARY,
      audits,
    };
  });
