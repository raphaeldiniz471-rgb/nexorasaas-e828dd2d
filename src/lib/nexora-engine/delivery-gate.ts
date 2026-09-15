/**
 * NEXORA — DELIVERY GATE (última decisão antes de entregar o site).
 *
 * O score visual NUNCA libera um site com requisito obrigatório ausente.
 * A fidelidade tem portão próprio, com três saídas possíveis:
 *
 *   APPROVED → todos os requisitos obrigatórios têm evidência
 *   REPAIR   → há falha corrigível: corrigir e revalidar
 *   BLOCKED  → requisito obrigatório segue sem evidência após o reparo
 */
import type { RequirementEvidenceReport } from "./requirement-evidence";

export type DeliveryDecision = "APPROVED" | "REPAIR" | "BLOCKED";

export type DeliveryGateResult = {
  decision: DeliveryDecision;
  /** Motivos legíveis, sempre presentes quando não é APPROVED. */
  reasons: string[];
  /** Requisitos que impedem a entrega. */
  blocking: string[];
  fidelityScore: number;
  directive: string;
};

export type DeliveryGateInput = {
  evidence: RequirementEvidenceReport;
  /** Requisitos de conteúdo/seção que a especificação exige e não achou. */
  missingRequiredSpec?: string[];
  /** Afirmações inventadas ainda presentes (crítico: nunca publicar como verdade). */
  inventedCritical?: string[];
  /** Erros críticos registrados pelo motor. */
  criticalErrors?: string[];
  /** Já houve rodada de reparo? Então não peça reparo de novo: bloqueie. */
  afterRepair?: boolean;
};

export function runDeliveryGate(input: DeliveryGateInput): DeliveryGateResult {
  const reasons: string[] = [];
  const blocking: string[] = [];

  for (const item of input.evidence.missingRequired) {
    blocking.push(`${item.id}:${item.code}`);
    reasons.push(`${item.id} ${item.demand}: ${item.gaps.join("; ")}`);
  }
  for (const item of input.evidence.partialRequired) {
    blocking.push(`${item.id}:${item.code}`);
    reasons.push(`${item.id} ${item.demand} entregue incompleto: ${item.gaps.join("; ")}`);
  }
  for (const id of input.missingRequiredSpec ?? []) {
    blocking.push(id);
    reasons.push(`${id}: requisito da especificação ausente no site final`);
  }
  for (const claim of input.inventedCritical ?? []) {
    blocking.push(`INVENTED:${claim}`);
    reasons.push(`afirmação não informada pelo cliente permanece no site: ${claim}`);
  }
  for (const code of input.criticalErrors ?? []) {
    blocking.push(code);
    reasons.push(`falha crítica do motor sem recuperação: ${code}`);
  }

  const decision: DeliveryDecision = blocking.length === 0 ? "APPROVED" : input.afterRepair ? "BLOCKED" : "REPAIR";

  return {
    decision,
    reasons,
    blocking: Array.from(new Set(blocking)),
    fidelityScore: input.evidence.score,
    directive: decision === "APPROVED" ? "" : [input.evidence.directive, ...reasons].filter(Boolean).join("\n"),
  };
}
