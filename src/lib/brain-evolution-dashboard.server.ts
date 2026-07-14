/**
 * NEXORA — BRAIN EVOLUTION DASHBOARD (FASE 4.8)
 * Somente leitura. Consolida visão da evolução dos brains.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { listEvolutionCandidates } from "./brain-evolution.server";

export interface EvolutionDashboard {
  brainsEvolving: number;
  pendingCandidates: number;
  approvedCandidates: number;
  rejectedCandidates: number;
  rollbacks: number;
  accumulatedGain: number;
  regressionsAvoided: number;
  recentCandidates: Awaited<ReturnType<typeof listEvolutionCandidates>>;
  byPeriod: Array<{ day: string; approved: number; rejected: number }>;
}

interface CandidateRow {
  brain: string;
  flow: string;
  status: string;
  expected_improvement: number;
  created_at: string;
}

export async function getBrainEvolutionDashboard(): Promise<EvolutionDashboard> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_evolution_candidates" as never)
    .select("brain, flow, status, expected_improvement, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  const rows = ((data ?? []) as unknown) as CandidateRow[];

  const brains = new Set<string>();
  let pending = 0,
    approved = 0,
    rejected = 0,
    rollback = 0,
    gain = 0;
  const byDay = new Map<string, { approved: number; rejected: number }>();
  for (const r of rows) {
    brains.add(`${r.brain}::${r.flow}`);
    if (r.status === "pending") pending++;
    if (r.status === "approved") {
      approved++;
      gain += Number(r.expected_improvement ?? 0);
    }
    if (r.status === "rejected") rejected++;
    if (r.status === "rollback") rollback++;
    const day = r.created_at.slice(0, 10);
    const bucket = byDay.get(day) ?? { approved: 0, rejected: 0 };
    if (r.status === "approved") bucket.approved++;
    if (r.status === "rejected") bucket.rejected++;
    byDay.set(day, bucket);
  }

  const recent = await listEvolutionCandidates();

  return {
    brainsEvolving: brains.size,
    pendingCandidates: pending,
    approvedCandidates: approved,
    rejectedCandidates: rejected,
    rollbacks: rollback,
    accumulatedGain: Math.round(gain * 10) / 10,
    regressionsAvoided: rejected,
    recentCandidates: recent.slice(0, 20),
    byPeriod: [...byDay.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([day, v]) => ({ day, ...v }))
      .slice(-14),
  };
}

export const BrainEvolutionDashboardService = { getBrainEvolutionDashboard };
