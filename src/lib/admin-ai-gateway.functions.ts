import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

async function ensureAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role")
    .eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("NEXORA_NOT_ADMIN");
}

export type GatewayMetrics = {
  windowHours: number;
  total: number;
  ok: number;
  errors: number;
  errorRate: number;
  rpm: number;
  latency: { p50: number; p95: number; avg: number };
  byProvider: Array<{ provider: string; model: string; calls: number; errors: number; avgLatency: number; credits: number }>;
  byTask: Array<{ task_type: string; calls: number; errors: number }>;
  recentErrors: Array<{ created_at: string; provider: string; model: string; task_type: string; error_code: string | null; attempt: number }>;
  topUsers: Array<{ user_id: string; calls: number; credits: number }>;
  providerHealth: Array<{ provider: string; lastStatus: string; lastError: string | null; lastAt: string }>;
};

function pct(arr: number[], p: number) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.floor((p / 100) * s.length));
  return s[i];
}

export const adminGatewayMetrics = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { hours?: number } | undefined) => ({ hours: Math.min(168, Math.max(1, d?.hours ?? 24)) }))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - data.hours * 3600_000).toISOString();

    const { data: rows } = await supabaseAdmin
      .from("ai_gateway_calls")
      .select("user_id,task_type,provider,model,status,latency_ms,cost_credits,error_code,attempt,created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(10000);

    const calls = rows ?? [];
    const ok = calls.filter(c => c.status === "ok" || c.status === "success" || c.status === "fallback").length;
    const errors = calls.length - ok;
    const latencies = calls.map(c => c.latency_ms ?? 0).filter(n => n > 0);

    const provMap = new Map<string, { provider: string; model: string; calls: number; errors: number; lat: number[]; credits: number }>();
    const taskMap = new Map<string, { calls: number; errors: number }>();
    const userMap = new Map<string, { calls: number; credits: number }>();
    const healthMap = new Map<string, { lastStatus: string; lastError: string | null; lastAt: string }>();

    for (const c of calls) {
      const pk = `${c.provider}::${c.model}`;
      const p = provMap.get(pk) ?? { provider: c.provider, model: c.model, calls: 0, errors: 0, lat: [], credits: 0 };
      p.calls++;
      if (c.status === "error") p.errors++;
      if (c.latency_ms) p.lat.push(c.latency_ms);
      p.credits += c.cost_credits ?? 0;
      provMap.set(pk, p);

      const t = taskMap.get(c.task_type) ?? { calls: 0, errors: 0 };
      t.calls++; if (c.status === "error") t.errors++;
      taskMap.set(c.task_type, t);

      if (c.user_id) {
        const u = userMap.get(c.user_id) ?? { calls: 0, credits: 0 };
        u.calls++; u.credits += c.cost_credits ?? 0;
        userMap.set(c.user_id, u);
      }

      if (!healthMap.has(c.provider)) {
        healthMap.set(c.provider, { lastStatus: c.status, lastError: c.error_code, lastAt: c.created_at });
      }
    }

    return {
      windowHours: data.hours,
      total: calls.length,
      ok, errors,
      errorRate: calls.length ? errors / calls.length : 0,
      rpm: calls.length / (data.hours * 60),
      latency: {
        p50: pct(latencies, 50),
        p95: pct(latencies, 95),
        avg: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0,
      },
      byProvider: [...provMap.values()].map(p => ({
        provider: p.provider, model: p.model, calls: p.calls, errors: p.errors,
        avgLatency: p.lat.length ? Math.round(p.lat.reduce((a, b) => a + b, 0) / p.lat.length) : 0,
        credits: p.credits,
      })).sort((a, b) => b.calls - a.calls),
      byTask: [...taskMap.entries()].map(([task_type, v]) => ({ task_type, ...v })).sort((a, b) => b.calls - a.calls),
      recentErrors: calls.filter(c => c.status === "error").slice(0, 20).map(c => ({
        created_at: c.created_at, provider: c.provider, model: c.model,
        task_type: c.task_type, error_code: c.error_code, attempt: c.attempt,
      })),
      topUsers: [...userMap.entries()].map(([user_id, v]) => ({ user_id, ...v }))
        .sort((a, b) => b.calls - a.calls).slice(0, 10),
      providerHealth: [...healthMap.entries()].map(([provider, v]) => ({ provider, ...v })),
    } satisfies GatewayMetrics;
  });
