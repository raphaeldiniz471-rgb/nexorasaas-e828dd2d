/**
 * NEXORA — BRAIN PERFORMANCE (FASE 4.6)
 *
 * Agregação de métricas históricas por cérebro/flow.
 * Somente leitura de nexora_quality_logs + upsert em nexora_brain_performance.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface BrainPerformance {
  brain_name: string;
  flow: string;
  total_generations: number;
  approval_rate: number;
  average_score: number;
  average_final_score: number;
  common_failures: unknown[];
  best_patterns: unknown[];
  worst_patterns: unknown[];
  evolution_score: number;
  updated_at: string;
}

interface QualityLogRow {
  flow: string;
  meta: Record<string, unknown> | null;
  passed: boolean | null;
  score: number | null;
  final_score: number | null;
  issues: unknown;
}

const MAX_LOGS = 500;

/** Analisa performance de um cérebro/flow a partir de quality logs. */
export async function analyzeBrainPerformance(brainName: string, flow: string): Promise<BrainPerformance | null> {
  // FASE 5.0 — usa coluna dedicada `brain` (com fallback via meta->>brain para registros antigos).
  const { data, error } = await supabaseAdmin
    .from("nexora_quality_logs" as never)
    .select("flow, meta, passed, score, final_score, issues")
    .eq("flow", flow)
    .or(`brain.eq.${brainName},meta->>brain.eq.${brainName}`)
    .order("created_at", { ascending: false })
    .limit(MAX_LOGS);


  if (error) {
    console.warn("[brain-performance] analyze failed", error.message);
    return null;
  }

  const rows = ((data ?? []) as unknown) as QualityLogRow[];
  if (rows.length === 0) return null;

  const total = rows.length;
  const approved = rows.filter((r) => r.passed === true).length;
  const scoreSum = rows.reduce((a, r) => a + (r.score ?? 0), 0);
  const finalSum = rows.reduce((a, r) => a + (r.final_score ?? r.score ?? 0), 0);

  const approvalRate = approved / total;
  const avgScore = scoreSum / total;
  const avgFinal = finalSum / total;

  // Coleta issues comuns
  const failCount = new Map<string, number>();
  for (const r of rows) {
    if (r.passed) continue;
    const issues = Array.isArray(r.issues) ? (r.issues as unknown[]) : [];
    for (const it of issues) {
      const key =
        typeof it === "string"
          ? it
          : typeof (it as { code?: string })?.code === "string"
            ? (it as { code: string }).code
            : typeof (it as { message?: string })?.message === "string"
              ? (it as { message: string }).message
              : null;
      if (!key) continue;
      failCount.set(key, (failCount.get(key) ?? 0) + 1);
    }
  }
  const commonFailures = [...failCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k, count]) => ({ key: k, count }));

  const evolutionScore = Math.round(
    (avgFinal * 0.6 + approvalRate * 100 * 0.4) * 10,
  ) / 10;

  const record = {
    brain_name: brainName,
    flow,
    total_generations: total,
    approval_rate: approvalRate,
    average_score: avgScore,
    average_final_score: avgFinal,
    common_failures: commonFailures,
    best_patterns: [] as unknown[],
    worst_patterns: [] as unknown[],
    evolution_score: evolutionScore,
  };
  return { ...record, updated_at: new Date().toISOString() };
}

/** Persiste (upsert) performance calculada. Fire-and-forget seguro. */
export async function updateBrainPerformance(brainName: string, flow: string): Promise<void> {
  try {
    const perf = await analyzeBrainPerformance(brainName, flow);
    if (!perf) return;
    const { error } = await supabaseAdmin
      .from("nexora_brain_performance" as never)
      .upsert(
        {
          brain_name: perf.brain_name,
          flow: perf.flow,
          total_generations: perf.total_generations,
          approval_rate: perf.approval_rate,
          average_score: perf.average_score,
          average_final_score: perf.average_final_score,
          common_failures: perf.common_failures as unknown,
          best_patterns: perf.best_patterns as unknown,
          worst_patterns: perf.worst_patterns as unknown,
          evolution_score: perf.evolution_score,
        } as never,
        { onConflict: "brain_name,flow" } as never,
      );
    if (error) console.warn("[brain-performance] upsert failed", error.message);
  } catch (err) {
    console.warn("[brain-performance] update error", err);
  }
}

export interface BrainRankingRow {
  brain_name: string;
  flow: string;
  evolution_score: number;
  approval_rate: number;
  average_final_score: number;
  total_generations: number;
}

/** Ranking de cérebros por evolution_score. */
export async function getBrainRanking(limit = 20): Promise<BrainRankingRow[]> {
  const { data, error } = await supabaseAdmin
    .from("nexora_brain_performance" as never)
    .select("brain_name, flow, evolution_score, approval_rate, average_final_score, total_generations")
    .order("evolution_score", { ascending: false })
    .limit(Math.min(limit, 100));
  if (error) {
    console.warn("[brain-performance] ranking failed", error.message);
    return [];
  }
  return ((data ?? []) as unknown) as BrainRankingRow[];
}

export const BrainPerformanceService = {
  analyzeBrainPerformance,
  updateBrainPerformance,
  getBrainRanking,
};
