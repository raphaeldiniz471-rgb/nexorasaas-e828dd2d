/**
 * NEXORA — QUALITY SIMULATION (FASE 4.4.4)
 *
 * Ambiente isolado para simular gerações candidatas sem afetar produção.
 * Não altera prompts vivos. Recebe um runner de geração e coleta scores
 * via Quality Gate existente (structural + optional semantic report externo).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { runWithQualityGate } from "./quality-gate.server";
import type { QualityReport } from "./quality-gate.server";

export interface SimulationInput<T> {
  flow: string;
  brain: string;
  candidateId?: string;
  runner: () => Promise<T>;
  evaluator: (output: T) => QualityReport;
  iterations?: number;
}

export interface SimulationRun {
  approved: boolean;
  score: number;
  retries: number;
  reasons: string[];
  durationMs: number;
}

export interface SimulationResult {
  flow: string;
  brain: string;
  runs: SimulationRun[];
  approvalRate: number;
  avgScore: number;
  retryRate: number;
  candidateId?: string;
}

/** Executa N simulações isoladas contra o mesmo runner+evaluator. */
export async function simulateCandidate<T>(input: SimulationInput<T>): Promise<SimulationResult> {
  const iterations = Math.max(1, Math.min(input.iterations ?? 3, 10));
  const runs: SimulationRun[] = [];

  for (let i = 0; i < iterations; i++) {
    const started = Date.now();
    try {
      const result = await runWithQualityGate({
        flow: `${input.flow}::sim`,
        userId: "00000000-0000-0000-0000-000000000000",
        profile: "normal",
        generate: async () => input.runner(),
        evaluate: input.evaluator,
        maxAttempts: 1,
      });
      runs.push({
        approved: result.report?.passed === true,
        score: Math.round(result.report?.score ?? 0),
        retries: result.attempts - 1,
        reasons: (result.report?.issues ?? []).slice(0, 5).map((x) => x.code ?? "issue"),
        durationMs: Date.now() - started,
      });
    } catch (e) {
      runs.push({
        approved: false,
        score: 0,
        retries: 0,
        reasons: [(e as Error)?.message ?? "simulation_error"],
        durationMs: Date.now() - started,
      });
    }
  }

  const total = runs.length;
  const approved = runs.filter((r) => r.approved).length;
  const withRetry = runs.filter((r) => r.retries > 0).length;
  const avgScore = total ? runs.reduce((s, r) => s + r.score, 0) / total : 0;

  const summary: SimulationResult = {
    flow: input.flow,
    brain: input.brain,
    runs,
    approvalRate: total ? Math.round((approved / total) * 100) : 0,
    avgScore: Math.round(avgScore),
    retryRate: total ? Math.round((withRetry / total) * 100) : 0,
    candidateId: input.candidateId,
  };

  if (input.candidateId) {
    await supabaseAdmin
      .from("nexora_prompt_candidates" as never)
      .update({
        simulation_score: summary.avgScore,
        meta: { last_simulation: summary } as unknown,
        status: "simulated",
      } as never)
      .eq("id", input.candidateId);
  }

  return summary;
}

/** Compara duas simulações (control vs candidate) e retorna deltas. */
export function compareSimulations(
  control: SimulationResult,
  candidate: SimulationResult,
): { approvalDelta: number; scoreDelta: number; retryDelta: number } {
  return {
    approvalDelta: candidate.approvalRate - control.approvalRate,
    scoreDelta: candidate.avgScore - control.avgScore,
    retryDelta: candidate.retryRate - control.retryRate,
  };
}

export const QualitySimulation = { simulateCandidate, compareSimulations };
