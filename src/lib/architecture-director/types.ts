/**
 * NEXORA — UNIQUE ARCHITECTURE ENGINE (contratos).
 *
 * REGRA ARQUITETURAL FINAL (documentada em código, não negociável):
 *  1. "Nenhuma arquitetura pode ser escolhida por lookup table quando existe
 *      intenção semântica suficiente para derivá-la."
 *  2. "Nenhum módulo downstream pode reinterpretar o prompt bruto."
 *  3. "Nenhum fallback genérico pode substituir uma arquitetura válida apenas
 *      porque ela é incomum."
 *
 * Cadeia oficial:
 *   raw prompt → semantic intent (visual-intent) → creative strategy
 *   → unique architecture (este módulo) → dynamic contract → generation → audit
 */

export type ConversionRole = "primary" | "supporting" | "none";

export type DerivedSection = {
  /** kind renderizável (hero, gallery, pricing, scheduling, ...) */
  kind: string;
  /** para que esta seção existe neste projeto específico */
  purpose: string;
  /** por que ela foi derivada (mecanismo causal) */
  reason: string;
  /** sinais semânticos que originaram a seção */
  sourceSignals: string[];
  conversionRole: ConversionRole;
  /** conteúdo que a seção exige para não inventar dados */
  contentRequirements: string[];
  emphasis: "low" | "medium" | "high";
};

export type DerivedPage = {
  slug: string;
  name: string;
  purpose: string;
  pageType: string;
  primaryGoal: string;
  navigationRole: "primary" | "secondary" | "utility";
  order: number;
  sourceSignals: string[];
  reason: string;
  sections: DerivedSection[];
};

export type ExperienceType = "LANDING_PAGE" | "SITE_MULTIPAGE";

export type ArchitectureSignals = {
  business: string;
  niche: string;
  goal: string;
  audience: string;
  positioning: string;
  features: string[];
  services: string[];
  contentVolume: "sparse" | "balanced" | "rich";
  conversion: string;
  navigation: string;
  specificity: number;
  explicitPages: string[];
  pageCountRequested: number | null;
  prohibited: string[];
  /** requisitos explícitos do usuário usados como evidência, não como autoridade paralela */
  explicitRequirements: string[];
};

export type ArchitectureMetrics = {
  templateFallbackRate: number;
  genericArchitectureRate: number;
  staticStrategyOverrideRate: number;
  architectureDiversityScore: number;
  intentArchitectureFidelity: number;
  architectureRecomposeRate: number;
};

export type ArchitectureValidation = {
  ok: boolean;
  score: number;
  checks: { id: string; ok: boolean; detail: string }[];
  failures: string[];
};

export type UniqueArchitecture = {
  version: "NEXORA_UNIQUE_ARCHITECTURE_V1";
  projectName: string;
  experienceType: ExperienceType;
  experienceReason: string;
  websiteType: string;
  pages: DerivedPage[];
  pageOrder: string[];
  conversionPriority: string[];
  contentRequirements: string[];
  signals: ArchitectureSignals;
  opening: string;
  heroStrategy: string;
  narrative: string;
  visualDirection: string;
  metrics: ArchitectureMetrics;
  validation: ArchitectureValidation;
  recomposeAttempts: number;
  /** rastreabilidade decisão → evidência do prompt */
  traceability: { decision: string; source: string; quote: string }[];
};
