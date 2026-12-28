/**
 * NEXORA — BRAIN EVOLUTION SIMULATOR (FASE 4.8)
 *
 * Compara métricas históricas (baseline) com projeção pós-evolução usando
 * benchmarks e learning events. Nunca chama IA diretamente.
 * Aplica Regression Guard automaticamente.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  updateCandidateStatus,
  createBrainVersion,
  getActiveBrainVersion,
  type BrainEvolutionCandidate,
} from "./brain-evolution.server";

export interface SimulationMetrics {
  finalScore: number;
  approvalRate: number;
  retryRate: number;
  cost: number;
  regressionRate: number;
}

export interface SimulationResult {
  baseline: SimulationMetrics;
  projected: SimulationMetrics;
  improvementScore: number;
  passedRegressionGuard: boolean;
  reasons: string[];
}

interface LearningRow {
  reward_score: number;
  quality_score: number | null;
  final_score: number | null;
  event_type: string;
  cost: number | null;
}

async function computeBaseline(brain: string, flow: string): Promise<SimulationMetrics> {
  const { data } = await supabaseAdmin
    .from("nexora_learning_events" as never)
    .select("reward_score, quality_score, final_score, event_type, cost")
    .eq("brain_name", brain)
    .eq("flow", flow)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = ((data ?? []) as unknown) as LearningRow[];
  if (rows.length === 0) {
    return { finalScore: 0, approvalRate: 0, retryRate: 0, cost: 0, regressionRate: 0 };
  }
  const n = rows.length;
  const finalScore = rows.reduce((a, r) => a + Number(r.final_score ?? r.quality_score ?? 0), 0) / n;
  const approvals = rows.filter((r) => r.event_type === "success" || r.event_type === "improvement").length;
  const regressions = rows.filter((r) => r.event_type === "regression").length;
  const failures = rows.filter((r) => r.event_type === "failure").length;
  const cost = rows.reduce((a, r) => a + Number(r.cost ?? 0), 0) / n;
  return {
    finalScore,
    approvalRate: approvals / n,
    retryRate: failures / n,
    cost,
    regressionRate: regressions / n,
  };
}

function project(baseline: SimulationMetrics, expected: number, confidence: number): SimulationMetrics {
  const factor = Math.max(0, Math.min(1, confidence));
  const gain = expected * factor;
  return {
    finalScore: Math.min(100, baseline.finalScore + gain),
    approvalRate: Math.min(1, baseline.approvalRate + gain / 200),
    retryRate: Math.max(0, baseline.retryRate - gain / 300),
    cost: baseline.cost, // sem alterar modelo
    regressionRate: baseline.regressionRate,
  };
}

/** Regression Guard: rejeita se piorar qualquer métrica-chave ou confiança insuficiente. */
function regressionGuard(
  baseline: SimulationMetrics,
  projected: SimulationMetrics,
  confidence: number,
): { pass: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (projected.finalScore < baseline.finalScore) reasons.push("finalScore caiu");
  if (projected.approvalRate < baseline.approvalRate) reasons.push("approvalRate caiu");
  if (projected.retryRate > baseline.retryRate) reasons.push("retryRate subiu");
  if (projected.regressionRate > baseline.regressionRate) reasons.push("regressionRate subiu");
  if (projected.cost > baseline.cost * 1.1 && projected.finalScore - baseline.finalScore < 5) {
    reasons.push("custo subiu sem ganho proporcional");
  }
  if (confidence < 0.8) reasons.push(`confiança ${(confidence * 100).toFixed(0)}% < 80%`);
  return { pass: reasons.length === 0, reasons };
}

export async function simulateCandidate(candidate: BrainEvolutionCandidate): Promise<SimulationResult> {
  const baseline = await computeBaseline(candidate.brain, candidate.flow);
  const projected = project(baseline, candidate.expectedImprovement, candidate.confidenceScore);
  const improvementScore = Math.round(
    ((projected.finalScore - baseline.finalScore) * 0.6 +
      (projected.approvalRate - baseline.approvalRate) * 100 * 0.4) *
      10,
  ) / 10;
  const guard = regressionGuard(baseline, projected, candidate.confidenceScore);
  return {
    baseline,
    projected,
    improvementScore,
    passedRegressionGuard: guard.pass,
    reasons: guard.reasons,
  };
}

/** Executa simulação + guard + atualiza status. Retorna decisão. */
export async function runSimulationPipeline(candidate: BrainEvolutionCandidate): Promise<{
  decision: "approved" | "rejected";
  result: SimulationResult;
  newVersion?: number;
}> {
  await updateCandidateStatus(candidate.id, "testing");
  const result = await simulateCandidate(candidate);
  if (!result.passedRegressionGuard || result.improvementScore <= 0) {
    await updateCandidateStatus(candidate.id, "rejected", result as unknown as Record<string, unknown>);
    return { decision: "rejected", result };
  }
  // Cria versão TESTING (nunca active) — produção só muda por decisão humana.
  const version = await createBrainVersion({
    brain: candidate.brain,
    flow: candidate.flow,
    configuration: { source: "auto-evolution", candidateId: candidate.id },
    promptRules: [{ reason: candidate.reason }],
    status: "testing",
  });
  await updateCandidateStatus(
    candidate.id,
    "approved",
    result as unknown as Record<string, unknown>,
    version ?? undefined,
  );
  return { decision: "approved", result, newVersion: version ?? undefined };
}

/** Rollback: arquiva versão testing e marca candidato rollback. */
export async function rollbackCandidate(candidateId: string): Promise<void> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_evolution_candidates" as never)
    .select("brain, flow, proposed_version")
    .eq("id", candidateId)
    .maybeSingle();
  const row = data as unknown as { brain: string; flow: string; proposed_version: number | null } | null;
  if (row?.proposed_version) {
    await supabaseAdmin
      .from("nexora_brain_versions" as never)
      .update({ status: "archived" } as never)
      .eq("brain_name", row.brain)
      .eq("flow", row.flow)
      .eq("version", row.proposed_version);
  }
  await updateCandidateStatus(candidateId, "rollback");
}

export const BrainEvolutionSimulator = {
  simulateCandidate,
  runSimulationPipeline,
  rollbackCandidate,
  getActiveBrainVersion,
  runPendingSimulations,
};

/** FASE 5 — Executa até N candidatos pending. Silencioso em erro. */
export async function runPendingSimulations(limit = 5): Promise<{ processed: number; approved: number; rejected: number }> {
  try {
    const { listEvolutionCandidates } = await import("./brain-evolution.server");
    const pending = await listEvolutionCandidates("pending");
    const slice = pending.slice(0, Math.max(1, Math.min(limit, 20)));
    let approved = 0;
    let rejected = 0;
    for (const c of slice) {
      try {
        const res = await runSimulationPipeline(c);
        if (res.decision === "approved") approved += 1;
        else rejected += 1;
      } catch (e) {
        console.warn("[brain-evolution-simulator] pipeline error", (e as Error)?.message);
      }
    }
    return { processed: slice.length, approved, rejected };
  } catch (e) {
    console.warn("[brain-evolution-simulator] runPending error", (e as Error)?.message);
    return { processed: 0, approved: 0, rejected: 0 };
  }
}
