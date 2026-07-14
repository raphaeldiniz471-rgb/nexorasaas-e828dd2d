/**
 * NEXORA — AUTONOMOUS QUALITY LAB DASHBOARD (FASE 4.4.4)
 *
 * Consolida: candidatos, experimentos, confiança agregada, ganhos estimados
 * e regressões detectadas nos últimos benchmarks. Read-only.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface CandidateRow {
  id: string;
  flow: string;
  brain: string;
  base_version: number | null;
  simulation_score: number;
  risk_score: number;
  estimated_gain: number;
  status: string;
  created_at: string;
  meta: Record<string, unknown>;
}

export interface LabDashboard {
  candidates: CandidateRow[];
  activeExperiments: Array<Record<string, unknown>>;
  avgConfidence: number;
  totalEstimatedGain: number;
  regressions: Array<{ testName: string; expected: number; actual: number }>;
  benchmarkSummary: { total: number; passed: number; failed: number };
}

export async function getAutonomousLabDashboard(): Promise<LabDashboard> {
  const [candRes, expRes, benchRes] = await Promise.all([
    supabaseAdmin
      .from("nexora_prompt_candidates" as never)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    supabaseAdmin
      .from("nexora_prompt_experiments" as never)
      .select("*")
      .eq("status", "running")
      .limit(50),
    supabaseAdmin
      .from("nexora_quality_benchmarks" as never)
      .select("test_name, expected_quality, actual_quality, passed")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const candidates = (candRes.data ?? []) as unknown as CandidateRow[];
  const experiments = (expRes.data ?? []) as unknown as Array<Record<string, unknown>>;
  const benchmarks = (benchRes.data ?? []) as unknown as Array<{
    test_name: string;
    expected_quality: number;
    actual_quality: number;
    passed: boolean;
  }>;

  const confidences = candidates
    .map((c) => Number((c.meta as { last_simulation?: { avgScore?: number } })?.last_simulation?.avgScore ?? 0))
    .filter((n) => Number.isFinite(n) && n > 0);
  const avgConfidence = confidences.length
    ? Math.round(confidences.reduce((s, n) => s + n, 0) / confidences.length)
    : 0;

  const totalEstimatedGain = candidates.reduce((s, c) => s + Number(c.estimated_gain ?? 0), 0);

  const regressions = benchmarks
    .filter((b) => !b.passed)
    .slice(0, 20)
    .map((b) => ({
      testName: b.test_name,
      expected: Number(b.expected_quality ?? 0),
      actual: Number(b.actual_quality ?? 0),
    }));

  const passed = benchmarks.filter((b) => b.passed).length;

  return {
    candidates,
    activeExperiments: experiments,
    avgConfidence,
    totalEstimatedGain: Math.round(totalEstimatedGain),
    regressions,
    benchmarkSummary: {
      total: benchmarks.length,
      passed,
      failed: benchmarks.length - passed,
    },
  };
}

export const AutonomousLabDashboard = { getAutonomousLabDashboard };
