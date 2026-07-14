/**
 * NEXORA — LEARNING DASHBOARD (FASE 4.7)
 *
 * Consolida visão de aprendizado contínuo. Somente leitura.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { analyzeLearningPatterns, type LearningPatterns } from "./continuous-learning.server";

export interface LearningDashboard {
  totalEvents: number;
  avgReward: number;
  avgRewardRecent: number;
  improvementPct: number;
  eventsByType: Record<string, number>;
  patterns: LearningPatterns;
  pendingImprovements: number;
  topEvolvingBrains: Array<{ brain: string; flow: string; delta: number }>;
}

interface EventRow {
  event_type: string;
  reward_score: number;
  created_at: string;
}

export async function getLearningDashboard(): Promise<LearningDashboard> {
  const { data, error } = await supabaseAdmin
    .from("nexora_learning_events" as never)
    .select("event_type, reward_score, created_at")
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) console.warn("[learning-dashboard] fetch failed", error.message);
  const rows = ((data ?? []) as unknown) as EventRow[];

  const total = rows.length;
  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
  const recent = rows.filter((r) => new Date(r.created_at).getTime() >= cutoff);
  const older = rows.filter((r) => new Date(r.created_at).getTime() < cutoff);
  const avg = (arr: EventRow[]) => (arr.length ? arr.reduce((a, r) => a + Number(r.reward_score ?? 0), 0) / arr.length : 0);
  const avgAll = avg(rows);
  const avgRecent = avg(recent);
  const avgOlder = avg(older);
  const improvementPct = avgOlder > 0 ? ((avgRecent - avgOlder) / avgOlder) * 100 : 0;

  const byType: Record<string, number> = {};
  for (const r of rows) byType[r.event_type] = (byType[r.event_type] ?? 0) + 1;

  const patterns = await analyzeLearningPatterns();

  const { count } = await supabaseAdmin
    .from("nexora_prompt_improvements" as never)
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  return {
    totalEvents: total,
    avgReward: Math.round(avgAll * 10) / 10,
    avgRewardRecent: Math.round(avgRecent * 10) / 10,
    improvementPct: Math.round(improvementPct * 10) / 10,
    eventsByType: byType,
    patterns,
    pendingImprovements: count ?? 0,
    topEvolvingBrains: patterns.trends.slice(0, 10),
  };
}

export const LearningDashboardService = { getLearningDashboard };
