import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getIntelligenceMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const isAdmin = (roles ?? []).some((r) => r.role === "admin" || r.role === "owner");
    if (!isAdmin) throw new Error("FORBIDDEN");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Execuções 7d + autonomia real
    const { data: execs } = await supabaseAdmin
      .from("nexora_brain_execution_memory")
      .select("used_gateway, quality, duration_ms, brain_id, created_at")
      .gte("created_at", new Date(Date.now() - 7 * 86400_000).toISOString())
      .limit(5000);

    const rows = execs ?? [];
    const total = rows.length;
    const native = rows.filter((r) => !r.used_gateway).length;
    const nativeRate = total > 0 ? native / total : 0;
    const avgQuality = total > 0 ? rows.reduce((a, r) => a + Number(r.quality ?? 0), 0) / total : 0;
    const avgLatency = total > 0 ? rows.reduce((a, r) => a + Number(r.duration_ms ?? 0), 0) / total : 0;

    // Top brains
    const byBrain = new Map<string, { count: number; quality: number }>();
    for (const r of rows) {
      const k = r.brain_id ?? "unknown";
      const cur = byBrain.get(k) ?? { count: 0, quality: 0 };
      cur.count += 1;
      cur.quality += Number(r.quality ?? 0);
      byBrain.set(k, cur);
    }
    const topBrains = Array.from(byBrain.entries())
      .map(([brain, v]) => ({ brain, count: v.count, avgQuality: v.count > 0 ? v.quality / v.count : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Registry ativo
    const { count: brainsActive } = await supabaseAdmin
      .from("nexora_brain_registry")
      .select("*", { count: "exact", head: true })
      .eq("active", true);

    // Reputation top 5
    const { data: reputation } = await supabaseAdmin
      .from("nexora_brain_reputation")
      .select("brain_name, trust_score, quality_score, autonomy_score")
      .order("trust_score", { ascending: false })
      .limit(5);

    // Evolution ciclos 30d
    const { count: evolutionCycles } = await supabaseAdmin
      .from("nexora_brain_evolution")
      .select("*", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString());

    // Creative jobs saúde
    const { data: jobsByStatus } = await supabaseAdmin
      .from("nexora_creative_jobs")
      .select("status")
      .gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString());
    const jobsAgg = { queued: 0, pending: 0, processing: 0, done: 0, failed: 0 };
    for (const j of jobsByStatus ?? []) {
      const s = String(j.status ?? "").toLowerCase();
      if (s in jobsAgg) (jobsAgg as Record<string, number>)[s] += 1;
    }

    // Leads 30d
    const { count: leads30d } = await supabaseAdmin
      .from("landing_leads")
      .select("*", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString());

    return {
      overview: {
        total, native, nativeRate: +(nativeRate * 100).toFixed(2),
        avgQuality: +avgQuality.toFixed(3),
        avgLatencyMs: Math.round(avgLatency),
        brainsActive: brainsActive ?? 0,
        evolutionCycles: evolutionCycles ?? 0,
        leads30d: leads30d ?? 0,
      },
      topBrains,
      reputation: reputation ?? [],
      creativeJobs: jobsAgg,
    };
  });
