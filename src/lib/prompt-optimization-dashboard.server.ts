/**
 * NEXORA — PROMPT OPTIMIZATION DASHBOARD (FASE 4.4.3)
 *
 * Agrega: ranking de versões, experimentos ativos, vencedores, evolução histórica.
 * Puramente leitura — não afeta pipeline.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  computeWinnerScore,
  type PromptVersionRow,
} from "./prompt-registry.server";
import { listPendingMutations } from "./prompt-mutation.server";

export interface VersionRankingEntry {
  flow: string;
  brain: string;
  version: number;
  createdAt: string;
  approvalRate: number;
  avgFinalScore: number;
  retryRate: number;
  winnerScore: number;
  logCount: number;
}

export interface ExperimentRow {
  id: string;
  flow: string;
  brain: string;
  experiment_name: string;
  control_version: number;
  variant_version: number;
  traffic_percentage: number;
  status: string;
  winner_version: number | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface PromptOptimizationDashboard {
  ranking: VersionRankingEntry[];
  activeExperiments: ExperimentRow[];
  recentWinners: ExperimentRow[];
  historyByFlow: Array<{ flow: string; brain: string; points: Array<{ version: number; winnerScore: number; createdAt: string }> }>;
  pendingMutations: Array<Record<string, unknown>>;
}

export async function getPromptOptimizationDashboard(): Promise<PromptOptimizationDashboard> {
  const [versionsRes, logsRes, experimentsRes, mutations] = await Promise.all([
    supabaseAdmin
      .from("nexora_prompt_versions" as never)
      .select("id, flow, brain, version, prompt_hash, quality_score_before, quality_score_after, meta, created_at")
      .order("created_at", { ascending: true })
      .limit(1000),
    supabaseAdmin
      .from("nexora_quality_logs" as never)
      .select("flow, created_at, approved, final_score, retries")
      .order("created_at", { ascending: true })
      .limit(20000),
    supabaseAdmin
      .from("nexora_prompt_experiments" as never)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    listPendingMutations(30),
  ]);

  const versions = (versionsRes.data ?? []) as unknown as PromptVersionRow[];
  const logs = (logsRes.data ?? []) as unknown as Array<{
    flow: string;
    created_at: string;
    approved: boolean | null;
    final_score: number | null;
    retries: number | null;
  }>;
  const experiments = (experimentsRes.data ?? []) as unknown as ExperimentRow[];

  // Agrupar versions por (flow, brain) e computar janelas cronológicas.
  const groups = new Map<string, PromptVersionRow[]>();
  for (const v of versions) {
    const k = `${v.flow}::${v.brain}`;
    const arr = groups.get(k) ?? [];
    arr.push(v);
    groups.set(k, arr);
  }

  const ranking: VersionRankingEntry[] = [];
  const historyByFlow: PromptOptimizationDashboard["historyByFlow"] = [];

  for (const [key, list] of groups) {
    const [flow, brain] = key.split("::");
    const sorted = list.slice().sort((a, z) => a.version - z.version);
    const flowLogs = logs.filter((l) => l.flow === flow);
    const points: Array<{ version: number; winnerScore: number; createdAt: string }> = [];

    for (let i = 0; i < sorted.length; i++) {
      const v = sorted[i];
      const start = new Date(v.created_at).getTime();
      const end = sorted[i + 1] ? new Date(sorted[i + 1].created_at).getTime() : Number.POSITIVE_INFINITY;
      const bucket = flowLogs.filter((l) => {
        const t = new Date(l.created_at).getTime();
        return t >= start && t < end;
      });
      const total = bucket.length;
      const approved = bucket.filter((l) => l.approved === true).length;
      const withRetry = bucket.filter((l) => Number(l.retries ?? 0) > 0).length;
      const avgFinal = total
        ? bucket.reduce((s, l) => s + Number(l.final_score ?? 0), 0) / total
        : 0;
      const approvalRate = total ? Math.round((approved / total) * 100) : 0;
      const retryRate = total ? Math.round((withRetry / total) * 100) : 0;
      const winnerScore = computeWinnerScore({ avgFinalScore: avgFinal, approvalRate, retryRate });

      ranking.push({
        flow,
        brain,
        version: v.version,
        createdAt: v.created_at,
        approvalRate,
        avgFinalScore: Math.round(avgFinal),
        retryRate,
        winnerScore,
        logCount: total,
      });
      points.push({ version: v.version, winnerScore, createdAt: v.created_at });
    }
    historyByFlow.push({ flow, brain, points });
  }

  ranking.sort((a, z) => z.winnerScore - a.winnerScore);

  const activeExperiments = experiments.filter((e) => e.status === "running");
  const recentWinners = experiments
    .filter((e) => e.status === "finished" && e.winner_version !== null)
    .slice(0, 20);

  return {
    ranking: ranking.slice(0, 50),
    activeExperiments,
    recentWinners,
    historyByFlow,
    pendingMutations: mutations,
  };
}

export const PromptOptimizationDashboard = { getPromptOptimizationDashboard };
