/**
 * NEXORA V40.2 — GENERATION INPUT FIREWALL (contratos).
 *
 * rawPrompt → V40 → V40.1 → CleanGenerationContext → **V40.2 Firewall** →
 * V39 composição → gerador → V41.
 *
 * Regra absoluta: depois do CleanGenerationContext, o gerador NÃO recebe mais
 * o prompt bruto como fonte de copy. Só valores semanticamente tipados.
 */
import type { SemanticType } from "../semantic-sanitizer/types";

/** Tipos operacionais adicionais usados pelo firewall. */
export type FirewallValueType =
  | SemanticType
  | "BUSINESS_GOAL"
  | "USER_INTENT"
  | "MISSING";

/** Todo valor entregue ao gerador é atomicamente tipado. */
export type TypedContextValue = {
  value: string;
  type: FirewallValueType;
  source: "explicit" | "inferred" | "system";
  confidence: number;
  /** pode ser escrito literalmente no site? */
  publishable: boolean;
  /** pode originar copy derivada? (INSTRUCTION → false) */
  derivable: boolean;
  reason?: string;
};

/** Identidade indivisível: "Torque Garage" nunca vira "Torque" + "Garage". */
export type BrandEntity = {
  canonicalName: string;
  tokens: string[];
  immutable: true;
  /** slogans fornecidos pelo usuário — protegidos como identidade */
  slogans?: string[];
};

export type GenerationInput = {
  version: "V40.2";
  brand: BrandEntity | null;
  /** conteúdo autorizado (publishable = true) */
  allowed: TypedContextValue[];
  /** conteúdo proibido como copy (instruções, tom, objetivo, restrição) */
  forbidden: TypedContextValue[];
  instructions: TypedContextValue[];
  facts: TypedContextValue[];
  preferences: TypedContextValue[];
  constraints: TypedContextValue[];
  goals: TypedContextValue[];
  services: TypedContextValue[];
  products: TypedContextValue[];
  missing: string[];
  /** literais que não podem aparecer no HTML final (usados pelo V41) */
  forbiddenLiterals: string[];
  /** instruções operacionais separadas do conteúdo */
  safeGenerationInstructions: string[];
};

export const DERIVATION_POLICY = {
  USER_FACT: "contextual copy",
  USER_INTENT: "generation behavior",
  USER_PREFERENCE: "visual/content direction",
  USER_CONSTRAINT: "restriction",
  INSTRUCTION: "execution only",
} as const;
