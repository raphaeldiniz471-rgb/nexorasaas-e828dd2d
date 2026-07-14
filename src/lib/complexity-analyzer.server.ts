/**
 * NEXORA — COMPLEXITY ANALYZER (FASE 4.5)
 *
 * Classifica a complexidade da tarefa em: low, medium, high, critical.
 * Puramente heurístico, determinístico e sem chamada a IA.
 */

export type Complexity = "low" | "medium" | "high" | "critical";

export interface ComplexityInput {
  flow: string;
  inputSize?: number; // ex.: nº de caracteres do prompt
  outputType?: "text" | "html" | "json" | "spec" | "creative" | "video" | "site";
  risk?: "low" | "medium" | "high";
  impact?: "isolated" | "user" | "system"; // impacto no sistema
  requiresSemantic?: boolean;
}

export interface ComplexityReport {
  complexity: Complexity;
  score: number; // 0..100
  reasons: string[];
}

const CRITICAL_FLOWS = new Set([
  "sites",
  "projects",
  "system_blueprint",
  "video_spec",
]);

export function analyzeComplexity(input: ComplexityInput): ComplexityReport {
  const reasons: string[] = [];
  let score = 0;

  // Fluxo crítico por natureza
  if (CRITICAL_FLOWS.has(input.flow)) {
    score += 35;
    reasons.push("critical_flow");
  }

  // Tamanho do input
  const size = Number(input.inputSize ?? 0);
  if (size > 4000) {
    score += 25;
    reasons.push("large_input");
  } else if (size > 1500) {
    score += 15;
    reasons.push("medium_input");
  } else if (size > 400) {
    score += 5;
  }

  // Tipo de output
  switch (input.outputType) {
    case "site":
    case "spec":
      score += 25;
      reasons.push(`output_${input.outputType}`);
      break;
    case "html":
    case "video":
      score += 18;
      reasons.push(`output_${input.outputType}`);
      break;
    case "creative":
    case "json":
      score += 10;
      break;
    default:
      break;
  }

  // Risco declarado
  if (input.risk === "high") {
    score += 20;
    reasons.push("high_risk");
  } else if (input.risk === "medium") {
    score += 10;
  }

  // Impacto no sistema
  if (input.impact === "system") {
    score += 20;
    reasons.push("system_impact");
  } else if (input.impact === "user") {
    score += 10;
  }

  // Requer análise semântica
  if (input.requiresSemantic) {
    score += 10;
    reasons.push("semantic_required");
  }

  score = Math.max(0, Math.min(100, score));

  let complexity: Complexity;
  if (score >= 75) complexity = "critical";
  else if (score >= 50) complexity = "high";
  else if (score >= 25) complexity = "medium";
  else complexity = "low";

  return { complexity, score, reasons };
}

export const ComplexityAnalyzer = { analyzeComplexity };
