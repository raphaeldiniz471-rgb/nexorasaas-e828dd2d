/**
 * NEXORA 10.2 — Endpoint público de métricas de performance (admin-only ler; público lê agregados).
 * GET /api/public/hooks/perf-metrics?apikey=<publishable>
 * Retorna: latência média por brain, custo IA, native rate, cache hit, últimas 24h.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { cacheStats } from "@/lib/perf-cache.server";

async function handle() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const supa = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: { fetch: ((i: RequestInfo | URL, init?: RequestInit) => {
      const h = new Headers(init?.headers);
      if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
      h.set("apikey", key);
      return fetch(i, { ...init, headers: h });
    }) as typeof fetch },
  });

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: calls } = await supa
    .from("ai_gateway_calls")
    .select("brain_name, provider, latency_ms, cost_credits, status")
    .gte("created_at", since)
    .limit(5000);

  const byBrain = new Map<string, { n: number; lat: number; cost: number; ok: number }>();
  for (const c of calls ?? []) {
    const k = (c as { brain_name?: string }).brain_name ?? "unknown";
    const cur = byBrain.get(k) ?? { n: 0, lat: 0, cost: 0, ok: 0 };
    cur.n++;
    cur.lat += Number((c as { latency_ms?: number }).latency_ms ?? 0);
    cur.cost += Number((c as { cost_credits?: number }).cost_credits ?? 0);
    if ((c as { status?: string }).status === "ok") cur.ok++;
    byBrain.set(k, cur);
  }
  const brains = [...byBrain.entries()].map(([brain, v]) => ({
    brain,
    calls: v.n,
    avgLatencyMs: Math.round(v.lat / Math.max(1, v.n)),
    totalCostCredits: v.cost,
    successRate: +(v.ok / Math.max(1, v.n)).toFixed(3),
  })).sort((a, b) => b.calls - a.calls);

  const totalCalls = brains.reduce((s, b) => s + b.calls, 0);
  const totalOk = brains.reduce((s, b) => s + b.calls * b.successRate, 0);

  return Response.json({
    windowHours: 24,
    totalCalls,
    globalSuccessRate: totalCalls ? +(totalOk / totalCalls).toFixed(3) : null,
    brains,
    cache: cacheStats(),
    generatedAt: new Date().toISOString(),
  });
}

export const Route = createFileRoute("/api/public/hooks/perf-metrics")({
  server: { handlers: { GET: handle, POST: handle } },
});
