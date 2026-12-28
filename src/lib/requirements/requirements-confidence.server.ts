/**
 * NEXORA — REQUIREMENTS CONFIDENCE ENGINE.
 * Confiança derivada da forma como o requisito nasceu, não de opinião do LLM.
 * Requisitos LOW não podem gerar features importantes automaticamente.
 */
import type { Confidence, ExtractionType, RequirementsContract } from "./contract";

const WEIGHT: Record<ExtractionType, number> = { explicit: 1, inferred: 0.65, assumed: 0.35, unknown: 0.1 };

export function confidenceFromExtraction(t: ExtractionType): Confidence {
  return WEIGHT[t] >= 0.9 ? "HIGH" : WEIGHT[t] >= 0.5 ? "MEDIUM" : "LOW";
}

export type ConfidenceReport = {
  overall: Confidence;
  score: number;
  high: number;
  medium: number;
  low: number;
  lowConfidenceRequirements: string[];
  demotedFeatures: string[];
};

/** Recalcula confiança e rebaixa features apoiadas apenas em requisitos LOW. */
export function applyConfidenceEngine(contract: RequirementsContract): { contract: RequirementsContract; report: ConfidenceReport } {
  const byId = new Map(contract.requirements.map((r) => [r.id, r]));
  const requirements = contract.requirements.map((r) => ({ ...r, confidence: confidenceFromExtraction(r.sourceTrace.extractionType) }));
  const conf = new Map(requirements.map((r) => [r.id, r.confidence]));

  const demoted: string[] = [];
  const features = contract.features.filter((f) => {
    const c = conf.get(f.requirementId) ?? f.confidence;
    const supportEntity = contract.entities.find((e) => f.id === `FEAT-${e.name}`);
    const critical = !supportEntity; // features não-CRUD (relatórios, notificações, integrações)
    if (critical && c === "LOW") {
      demoted.push(f.name);
      return false;
    }
    return true;
  }).map((f) => ({ ...f, confidence: conf.get(f.requirementId) ?? f.confidence }));

  const high = requirements.filter((r) => r.confidence === "HIGH").length;
  const medium = requirements.filter((r) => r.confidence === "MEDIUM").length;
  const low = requirements.filter((r) => r.confidence === "LOW").length;
  const score = Math.round(((high + medium * 0.6 + low * 0.25) / Math.max(1, requirements.length)) * 100);
  const overall: Confidence = score >= 75 ? "HIGH" : score >= 50 ? "MEDIUM" : "LOW";
  const lowConfidenceRequirements = requirements.filter((r) => r.confidence === "LOW").map((r) => r.id);

  return {
    contract: {
      ...contract,
      requirements,
      features,
      entities: contract.entities.map((e) => ({ ...e, confidence: conf.get(e.requirementId) ?? e.confidence })),
      confidence: { overall, score, lowConfidenceRequirements },
    },
    report: { overall, score, high, medium, low, lowConfidenceRequirements, demotedFeatures: demoted },
  };
}

/** Reconstrói a origem de uma entidade: entidade → requisito → evidência. */
export function traceEntityOrigin(contract: RequirementsContract, entity: string) {
  const e = contract.entities.find((x) => x.name === entity);
  if (!e) return null;
  const req = contract.requirements.find((r) => r.id === e.requirementId) ?? null;
  return { entity: e.name, requirementId: e.requirementId, requirement: req?.statement ?? null, evidence: e.sourceTrace.evidence, extractionType: e.sourceTrace.extractionType };
}
