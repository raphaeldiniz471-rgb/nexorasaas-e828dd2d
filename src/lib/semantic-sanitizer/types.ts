/**
 * NEXORA V40.1 — SEMANTIC CONTEXT SANITIZER (contratos).
 *
 * Separação definitiva:
 *   INPUT DO USUÁRIO  ≠  METADADOS INTERNOS  ≠  CONTEÚDO PUBLICÁVEL
 *
 * Nenhum rótulo, chave, classificação interna ou instrução operacional pode
 * virar conteúdo do site só porque foi usado durante a interpretação.
 */
import type { SemanticContext } from "../prompt-intelligence/types";

export type SemanticType =
  | "INSTRUCTION"
  | "BRAND_IDENTITY"
  | "BUSINESS_FACT"
  | "SERVICE"
  | "PRODUCT"
  | "AUDIENCE"
  | "POSITIONING"
  | "TONE"
  | "DESIGN_PREFERENCE"
  | "CONVERSION_GOAL"
  | "CONSTRAINT"
  | "SOCIAL_PROOF"
  | "CONTACT"
  | "LOCATION"
  | "CONTENT"
  | "UNKNOWN";

/** Tipos cujo VALOR pode ser usado como conteúdo factual (respeitada a proveniência). */
export const PUBLISHABLE_TYPES: SemanticType[] = [
  "BRAND_IDENTITY",
  "BUSINESS_FACT",
  "SERVICE",
  "PRODUCT",
  "AUDIENCE",
  "POSITIONING",
  "SOCIAL_PROOF",
  "CONTACT",
  "LOCATION",
  "CONTENT",
];

export type ContentUnit = {
  value: string;
  semanticType: SemanticType;
  source: "explicit" | "inferred" | "system";
  confidence: number;
  publishable: boolean;
  reason?: string;
};

export type CleanGenerationContext = {
  version: "V40.1";
  /** Identidade validada — null quando não há evidência suficiente. */
  brandName: string | null;
  brandConfidence: number;
  businessType: string | null;
  audience: string | null;
  positioning: string | null;
  /** Sensação desejada — influencia estética/tom, NUNCA vira texto literal. */
  desiredFeeling: string | null;
  tone: string | null;
  businessGoal: string | null;
  conversionGoal: string | null;
  location: string | null;
  services: string[];
  products: string[];
  differentials: string[];
  facts: ContentUnit[];
  /** Unidades bloqueadas (instrução, rótulo, metadado) — nunca publicáveis. */
  blocked: ContentUnit[];
  /** Todos os textos literais proibidos no HTML final (usado pelo V41). */
  forbiddenLiterals: string[];
  units: ContentUnit[];
};

export type SanitizedResult = {
  clean: CleanGenerationContext;
  /** Contexto V40 com valores contaminados corrigidos (compatível com V39/V41). */
  context: SemanticContext;
};
