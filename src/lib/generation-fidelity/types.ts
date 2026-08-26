/**
 * NEXORA V41 — GENERATION FIDELITY LAYER (contratos).
 *
 * V40 = interpretação · V39 = diferenciação/composição · V41 = fidelidade.
 * O que o sistema ENTENDEU governa o que pode ser GERADO.
 */
import type { SemanticContext } from "../prompt-intelligence/types";
import type { CleanGenerationContext } from "../semantic-sanitizer/types";
import type { GenerationInput } from "../generation-input-firewall/types";
import type { ProvenanceLedger } from "../generation-integrity/types";

export type FidelitySeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export type FidelityDimension =
  | "identity"
  | "facts"
  | "intent"
  | "content"
  | "section"
  | "visual"
  | "copy"
  | "constraint";

/** Origem de qualquer conteúdo factual encontrado no HTML. */
export type FactProvenance = "USER_PROVIDED" | "INFERRED" | "SYSTEM_GENERATED" | "UNKNOWN";

export type FidelityViolation = {
  code: string;
  dimension: FidelityDimension;
  severity: FidelitySeverity;
  message: string;
  /** trecho literal encontrado no HTML (evidência) */
  evidence?: string;
  provenance?: FactProvenance;
  /** instrução objetiva de correção para o recompose */
  repair: string;
};

export type FidelityScores = Record<FidelityDimension, number> & { overall: number };

export type FidelityReport = {
  version: "V41";
  passed: boolean;
  scores: FidelityScores;
  violations: FidelityViolation[];
  /** severidade máxima encontrada (null quando não há violação) */
  worst: FidelitySeverity | null;
};

export type FidelityAuditInput = {
  html: string;
  ctx: SemanticContext;
  /** direção visual planejada pelo V39, quando disponível */
  plannedSections?: number;
  visualLanguage?: string;
  /** contexto limpo V40.1 — habilita o SemanticLeakageAuditor */
  clean?: CleanGenerationContext;
  /** entrada autorizada V40.2 — habilita o FirewallLeakageAuditor */
  firewall?: GenerationInput;
  /** registro de proveniência — habilita UnknownFactAuditor */
  ledger?: ProvenanceLedger;
};

export type { SemanticContext };

export const MAX_FIDELITY_RECOMPOSES = 3;

export const SEVERITY_WEIGHT: Record<FidelitySeverity, number> = {
  CRITICAL: 40,
  HIGH: 20,
  MEDIUM: 8,
  LOW: 3,
};
