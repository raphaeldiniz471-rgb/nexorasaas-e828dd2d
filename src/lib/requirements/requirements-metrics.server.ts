/**
 * NEXORA — REQUIREMENTS METRICS.
 * Observabilidade da camada de requisitos, sem inflar sucesso.
 */
import type { RequirementsContract } from "./contract";
import type { ValidationReport } from "./requirements-validator.server";

export type RequirementsSample = {
  ok: boolean;
  durationMs: number;
  requirementsCount: number;
  entitiesDetected: number;
  rulesDetected: number;
  workflowsDetected: number;
  assumptionsCount: number;
  blockingQuestionsCount: number;
  lowConfidenceRequirements: number;
  contractConversionErrors: number;
  domainContamination: number;
  engine: RequirementsContract["metadata"]["engine"];
};

const SAMPLES: RequirementsSample[] = [];
const MAX_SAMPLES = 500;

/** Entidades presentes no contrato sem qualquer evidência no prompt = contaminação. */
export function domainContaminationRate(contract: RequirementsContract): number {
  const prompt = contract.metadata.prompt.toLowerCase();
  const suspicious = contract.entities.filter((e) => {
    if (e.sourceTrace.extractionType === "explicit") return false;
    const evidence = (e.sourceTrace.evidence || "").toLowerCase();
    return !evidence || !prompt.includes(evidence.slice(0, 12).toLowerCase());
  });
  return contract.entities.length ? Number((suspicious.length / contract.entities.length).toFixed(4)) : 0;
}

export function buildRequirementsSample(input: { contract: RequirementsContract; validation: ValidationReport; durationMs: number }): RequirementsSample {
  const { contract, validation, durationMs } = input;
  return {
    ok: validation.ok,
    durationMs,
    requirementsCount: contract.requirements.length,
    entitiesDetected: contract.entities.length,
    rulesDetected: contract.businessRules.length,
    workflowsDetected: contract.workflows.length,
    assumptionsCount: contract.assumptions.length,
    blockingQuestionsCount: contract.openQuestions.filter((q) => q.classification === "BLOCKING").length,
    lowConfidenceRequirements: contract.confidence.lowConfidenceRequirements.length,
    contractConversionErrors: validation.errors.length,
    domainContamination: domainContaminationRate(contract),
    engine: contract.metadata.engine,
  };
}

export async function recordRequirementsMetrics(input: { contract: RequirementsContract; validation: ValidationReport; durationMs: number }): Promise<void> {
  const sample = buildRequirementsSample(input);
  SAMPLES.push(sample);
  if (SAMPLES.length > MAX_SAMPLES) SAMPLES.shift();
}

export function requirementsMetrics(samples: RequirementsSample[] = SAMPLES) {
  const total = samples.length;
  const avg = (f: (s: RequirementsSample) => number) => (total ? Number((samples.reduce((a, s) => a + f(s), 0) / total).toFixed(2)) : 0);
  return {
    total,
    requirements_generation_success_rate: total ? Number((samples.filter((s) => s.ok).length / total).toFixed(4)) : 0,
    requirements_validation_failure_rate: total ? Number((samples.filter((s) => !s.ok).length / total).toFixed(4)) : 0,
    average_generation_time: avg((s) => s.durationMs),
    requirements_count: avg((s) => s.requirementsCount),
    entities_detected: avg((s) => s.entitiesDetected),
    rules_detected: avg((s) => s.rulesDetected),
    workflows_detected: avg((s) => s.workflowsDetected),
    assumptions_count: avg((s) => s.assumptionsCount),
    blocking_questions_count: avg((s) => s.blockingQuestionsCount),
    low_confidence_requirements: avg((s) => s.lowConfidenceRequirements),
    contract_conversion_errors: avg((s) => s.contractConversionErrors),
    domain_contamination_rate: avg((s) => s.domainContamination),
  };
}
