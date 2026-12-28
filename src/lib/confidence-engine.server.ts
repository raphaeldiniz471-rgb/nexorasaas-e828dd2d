/**
 * NEXORA — CONFIDENCE ENGINE + REGRESSION GUARD (FASE 4.4.4)
 *
 * Calcula confiança de uma recomendação de mutação de prompt combinando:
 *  - volume de testes/simulações
 *  - melhoria média de score (candidate - control)
 *  - redução de retry
 *  - ausência de regressões nos benchmarks
 *
 * Regression Guard: bloqueia recomendações que reduzam qualidade,
 * aumentem retry ou quebrem fluxos existentes.
 */
import type { SimulationResult } from "./quality-simulation.server";
import type { BenchmarkRunResult } from "./quality-benchmark-runner.server";

export interface ConfidenceInput {
  control: SimulationResult;
  candidate: SimulationResult;
  benchmarks?: BenchmarkRunResult;
}

export interface ConfidenceReport {
  confidence: number; // 0..100
  scoreDelta: number;
  approvalDelta: number;
  retryDelta: number;
  regressionCount: number;
  reasons: string[];
}

export function computeConfidence({ control, candidate, benchmarks }: ConfidenceInput): ConfidenceReport {
  const scoreDelta = candidate.avgScore - control.avgScore;
  const approvalDelta = candidate.approvalRate - control.approvalRate;
  const retryDelta = candidate.retryRate - control.retryRate; // negativo = melhoria
  const regressionCount = benchmarks?.regressions.length ?? 0;

  const sampleSize = candidate.runs.length + control.runs.length + (benchmarks?.total ?? 0);
  const volumeFactor = clamp01(sampleSize / 30); // 30 execuções → confiança volumétrica 100%

  const scoreFactor = clamp01((scoreDelta + 20) / 40); // -20..+20 mapeado 0..1
  const approvalFactor = clamp01((approvalDelta + 20) / 40);
  const retryFactor = clamp01((-retryDelta + 20) / 40); // retry menor = melhor
  const regressionPenalty = regressionCount === 0 ? 1 : Math.max(0, 1 - regressionCount * 0.2);

  const raw =
    volumeFactor * 0.2 +
    scoreFactor * 0.35 +
    approvalFactor * 0.2 +
    retryFactor * 0.15 +
    regressionPenalty * 0.1;

  const reasons: string[] = [];
  if (scoreDelta < 0) reasons.push(`score regrediu ${scoreDelta}pts`);
  if (approvalDelta < 0) reasons.push(`aprovação caiu ${approvalDelta}%`);
  if (retryDelta > 0) reasons.push(`retry aumentou ${retryDelta}%`);
  if (regressionCount > 0) reasons.push(`${regressionCount} benchmark(s) regrediram`);
  if (sampleSize < 6) reasons.push(`amostra pequena (${sampleSize})`);

  return {
    confidence: Math.round(clamp01(raw) * 100),
    scoreDelta,
    approvalDelta,
    retryDelta,
    regressionCount,
    reasons,
  };
}

export interface RegressionGuardResult {
  approved: boolean;
  reasons: string[];
  confidence: number;
}

/**
 * Regression Guard — decide se uma mutação pode virar recomendação.
 * Regras de bloqueio:
 *   - qualquer redução de qualidade (scoreDelta < 0)
 *   - qualquer aumento de retry (retryDelta > 0)
 *   - qualquer benchmark quebrado (regressionCount > 0)
 *   - confiança abaixo do mínimo (default 60)
 */
export function evaluateRegressionGuard(
  report: ConfidenceReport,
  opts?: { minConfidence?: number },
): RegressionGuardResult {
  const minConfidence = opts?.minConfidence ?? 60;
  const reasons: string[] = [];
  if (report.scoreDelta < 0) reasons.push("score_regression");
  if (report.retryDelta > 0) reasons.push("retry_regression");
  if (report.regressionCount > 0) reasons.push("benchmark_regression");
  if (report.confidence < minConfidence) reasons.push(`confidence_below_${minConfidence}`);
  return {
    approved: reasons.length === 0,
    reasons: reasons.length ? reasons : report.reasons,
    confidence: report.confidence,
  };
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

export const ConfidenceEngine = { computeConfidence, evaluateRegressionGuard };
