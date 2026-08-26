/**
 * NEXORA V41 — cálculo do Fidelity Score.
 * O score NUNCA decide sozinho: CRITICAL ou HIGH reprovam mesmo com média alta.
 */
import { SEVERITY_WEIGHT, type FidelityDimension, type FidelityReport, type FidelityScores, type FidelityViolation } from "./types";

const DIMENSIONS: FidelityDimension[] = [
  "identity",
  "facts",
  "intent",
  "content",
  "section",
  "visual",
  "copy",
  "constraint",
];

export function computeScores(violations: FidelityViolation[]): FidelityScores {
  const scores = {} as FidelityScores;
  for (const d of DIMENSIONS) {
    const penalty = violations
      .filter((v) => v.dimension === d)
      .reduce((a, v) => a + SEVERITY_WEIGHT[v.severity], 0);
    scores[d] = Math.max(0, 100 - penalty);
  }
  const total = violations.reduce((a, v) => a + SEVERITY_WEIGHT[v.severity], 0);
  scores.overall = Math.max(0, 100 - total);
  return scores;
}

export function worstSeverity(violations: FidelityViolation[]): FidelityReport["worst"] {
  if (violations.some((v) => v.severity === "CRITICAL")) return "CRITICAL";
  if (violations.some((v) => v.severity === "HIGH")) return "HIGH";
  if (violations.some((v) => v.severity === "MEDIUM")) return "MEDIUM";
  if (violations.length) return "LOW";
  return null;
}

export function buildReport(violations: FidelityViolation[]): FidelityReport {
  const scores = computeScores(violations);
  const worst = worstSeverity(violations);
  const blocking = worst === "CRITICAL" || worst === "HIGH";
  return {
    version: "V41",
    passed: !blocking && scores.overall >= 75,
    scores,
    violations,
    worst,
  };
}
