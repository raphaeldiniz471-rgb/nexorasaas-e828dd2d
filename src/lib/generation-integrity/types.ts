/**
 * NEXORA — GENERATION INTEGRITY (camada final, consolidada).
 *
 * Princípio central:
 *   Fatos precisam de origem. Instruções viram comportamento.
 *   Preferências viram direção. Restrições viram limites.
 *   Objetivos viram estratégia. Copy pode ser criativa.
 *   Fatos não podem ser criados. A estrutura pode variar.
 *   A identidade não pode ser alterada.
 */
import type { FidelityViolation } from "../generation-fidelity/types";

/** Origem rastreável de qualquer unidade factual usada na geração. */
export type ProvenanceSource =
  | "USER_PROVIDED"
  | "USER_INTENT"
  | "USER_PREFERENCE"
  | "USER_CONSTRAINT"
  | "AI_DERIVED"
  | "SYSTEM_STRUCTURAL"
  | "UNKNOWN";

export type FactUnit = {
  value: string;
  /** BRAND_IDENTITY | BUSINESS_FACT | SERVICE | ... | GENERATED_COPY */
  type: string;
  source: ProvenanceSource;
  confidence: number;
  publishable: boolean;
  derivable: boolean;
  /** cadeia de origem: ["prompt"], ["session"], ["positioning:trust"] ... */
  derivedFrom: string[];
};

export type ProvenanceLedger = {
  units: FactUnit[];
  /** texto normalizado de TUDO que o usuário realmente forneceu (evidência) */
  evidence: string;
  /** números/valores literais presentes na evidência */
  evidenceNumbers: Set<string>;
  brandName: string | null;
  /** o usuário forneceu depoimentos reais? */
  testimonialsAvailable: boolean;
  contact: { phone: boolean; email: boolean; address: boolean; hours: boolean };
  pricing: boolean;
  /** briefing raso: conteúdo ilustrativo plausível é permitido (exceto contato/promoção) */
  illustrative: boolean;
};

export type IntegrityDimension =
  | "semanticIntegrity"
  | "factualIntegrity"
  | "instructionIntegrity"
  | "brandIntegrity"
  | "structuralIntegrity"
  | "copyIntegrity"
  | "provenanceIntegrity"
  | "visualIntentIntegrity";

export type IntegrityScores = Record<IntegrityDimension, number> & {
  overallIntegrityScore: number;
};

export type IntegrityVerdict = "APPROVED" | "RECOMPOSE" | "SAFE_FALLBACK";

export type IntegrityChecklist = {
  generated: boolean;
  fidelity_pass: boolean;
  semantic_leakage: boolean;
  unknown_factual_claims: number;
  raw_prompt_leak: number;
  internal_metadata_leak: number;
  brand_integrity: "pass" | "fail";
};

export type IntegrityResult = {
  verdict: IntegrityVerdict;
  approved: boolean;
  scores: IntegrityScores;
  checklist: IntegrityChecklist;
  violations: FidelityViolation[];
  /** garantia auditável: uso do prompt bruto como conteúdo */
  rawPromptUsageInGeneration: number;
};

/** Mapeia códigos de violação → dimensão de integridade. */
export const DIMENSION_OF_CODE = (code: string): IntegrityDimension => {
  if (code.startsWith("BRAND")) return "brandIntegrity";
  if (code.includes("INSTRUCTION")) return "instructionIntegrity";
  if (code.includes("RAW_PROMPT") || code.includes("LABEL") || code.includes("METADATA"))
    return "semanticIntegrity";
  if (code.includes("UNKNOWN_FACT") || code.includes("UNAUTHORIZED_FACT") || code.startsWith("INVENTED"))
    return "factualIntegrity";
  if (code.includes("SECTION") || code.includes("COMPONENT")) return "structuralIntegrity";
  if (code.includes("TEMPLATE") || code.includes("COPY") || code.includes("REPETITION")) return "copyIntegrity";
  if (code.includes("VISUAL")) return "visualIntentIntegrity";
  if (code.includes("DERIVATION") || code.includes("PROVENANCE")) return "provenanceIntegrity";
  return "semanticIntegrity";
};
