/**
 * NEXORA — AI DESIGN GENERATION ENGINE (contratos).
 *
 * Cadeia oficial:
 * PROMPT → INTERPRETAÇÃO SEMÂNTICA → INTENÇÃO → DIREÇÃO CRIATIVA → DIREÇÃO ARTÍSTICA
 * → ARQUITETURA DA EXPERIÊNCIA → COMPOSIÇÃO DAS SEÇÕES → COMPONENTES → DESIGN SYSTEM
 * → RENDERER → PREVIEW → CÓDIGO/PUBLICAÇÃO
 *
 * Regra máxima: o prompt do usuário é a principal fonte de verdade.
 * Nicho NUNCA é template; é apenas uma das variáveis da inteligência.
 */

import type { GoalIntent } from "./semantic-extraction";
import type { VisualConstraints } from "./visual-constraints";

export type { GoalIntent } from "./semantic-extraction";

export type Evidence = {
  /** Campo da interpretação que sustenta a decisão. */
  field: string;
  /** Trecho real do prompt (nunca inventado). */
  quote: string;
};

export type ConstraintKind = "forbid" | "require";

export type UserConstraint = {
  kind: ConstraintKind;
  /** alvo normalizado: "cards" | "dark" | "light" | "animation" | "stock-photos" | ... */
  target: string;
  quote: string;
};

export type ColorMode = "light" | "dark" | "auto";

export type PositioningLevel =
  | "luxury"
  | "premium"
  | "mainstream"
  | "accessible"
  | "institutional"
  | "unknown";

export type MotionLevel = "none" | "subtle" | "expressive" | "cinematic";

export type DensityLevel = "ultra-low" | "low" | "medium" | "high";

export type NavigationStrategy = "none" | "minimal" | "standard" | "sectioned";

export type OpeningKind =
  | "image"
  | "statement"
  | "manifesto"
  | "product"
  | "demo"
  | "gallery"
  | "editorial"
  | "interface"
  | "commercial"
  | "immersive"
  | "navigation"
  | "hero";

export type ConversionStrategy =
  | "booking"
  | "reservation"
  | "purchase"
  | "lead"
  | "contact"
  | "signup"
  | "discovery";

export type PromptInterpretation = {
  sourcePrompt: string;
  business: string;
  niche: string;
  goal: string;
  audience: string;
  positioning: PositioningLevel;
  personality: string[];
  emotions: string[];
  atmosphere: string[];
  styles: string[];
  references: { kind: "site" | "brand" | "image" | "aesthetic"; value: string }[];
  contentVolume: "sparse" | "balanced" | "rich";
  density: DensityLevel;
  sophistication: number; // 1..5
  colors: { requested: string[]; mode: ColorMode; explicitBackground: ColorMode | null };
  typography: { requested: string | null; feel: "editorial" | "geometric" | "humanist" | "technical" };
  imagery: { requested: boolean; treatment: string[]; subjects: string[] };
  motion: MotionLevel;
  interactions: string[];
  navigation: NavigationStrategy;
  /** Compat: equivale a positiveStructureHints. */
  structureHints: string[];
  /** Estrutura afirmada pelo usuário. */
  positiveStructureHints: string[];
  /** Estrutura rejeitada/proibida pelo usuário (tokens semânticos). */
  negativeStructureHints: string[];
  /** Seções pedidas explicitamente (prioridade máxima; densidade não pode remover). */
  explicitSectionRequests: string[];
  /** Quantidade de seções pedida explicitamente ("crie 8 seções"). */
  requestedSectionCount: number | null;
  /** Objetivo comercial extraído por contexto (nunca por heading). */
  goalIntent: GoalIntent;
  openingHint: OpeningKind | null;
  cta: { label: string | null; strategy: ConversionStrategy };
  features: string[];
  priorities: string[];
  constraints: UserConstraint[];
  /** Restrições visuais estruturadas (positivas, negativas, exigidas). V4. */
  visualConstraints: VisualConstraints;
  device: "responsive" | "mobile-first" | "desktop-first";
  /** 0..1 — quão específico foi o prompt (0 = genérico → DEFAULT INTELLIGENCE). */
  specificity: number;
  evidence: Evidence[];
};

export type CreativeDirection = {
  visualLanguage: string;
  architecture: string;
  rhythm: "staccato" | "steady" | "flowing" | "cinematic";
  composition: "centered" | "asymmetric" | "editorial" | "grid" | "stacked" | "immersive";
  hierarchy: "type-dominant" | "image-dominant" | "product-dominant" | "balanced";
  typography: { headingScale: "compact" | "large" | "display"; family: string; feel: string };
  colors: { mode: ColorMode; accents: string[]; surfaceStrategy: string };
  imageTreatment: string;
  textToImageRatio: number; // 0..1 (1 = tudo texto)
  density: DensityLevel;
  componentStyle: {
    cards: boolean;
    borders: "none" | "hairline" | "solid";
    radius: "none" | "sm" | "md" | "lg" | "xl";
    buttons: "pill" | "rounded" | "square";
    accent: "gradient" | "solid" | "outline" | "underline";
  };
  behavior: string[];
  motion: MotionLevel;
  ctaStrategy: { strategy: ConversionStrategy; intensity: "soft" | "balanced" | "aggressive"; label: string };
  reasons: { decision: string; why: string; evidence: Evidence[] }[];
};

export type SectionWidth = "contained" | "wide" | "full";

export type ComposedSection = {
  kind: string;
  role: string;
  variant: string;
  width: SectionWidth;
  columns: number;
  asymmetric: boolean;
  overlap: boolean;
  emphasis: "low" | "medium" | "high";
  /** EXPLICIT=100, STRONG_INTENT=80, CONVERSION=70, SEMANTIC=50, DEFAULT=20. */
  priority: number;
  why: string;
  evidence: Evidence[];
};

export type ExperienceArchitecture = {
  opening: OpeningKind;
  hasHero: boolean;
  navigation: NavigationStrategy;
  sections: ComposedSection[];
  container: { maxWidth: number; gutter: "tight" | "normal" | "generous" };
  storytelling: boolean;
  gallery: boolean;
  cardsAllowed: boolean;
  footer: "none" | "minimal" | "columns" | "bold" | "split";
  sectionCount: number;
};

export type StructuralFingerprint = {
  hash: string;
  signature: string;
  tokens: string[];
};

export type VisualReasoning = {
  statement: string;
  decisions: { decision: string; why: string; evidence: Evidence[] }[];
};

export type VisualGenerationPlan = {
  version: "NEXORA_AI_DESIGN_ENGINE_V1";
  interpretation: PromptInterpretation;
  direction: CreativeDirection;
  architecture: ExperienceArchitecture;
  fingerprint: StructuralFingerprint;
  reasoning: VisualReasoning;
  /** Diretiva textual injetada no gerador (renderer atual). */
  directive: string;
  /** Arquitetura visual planejada antes dos componentes (V42). */
  pageArchitecture?: import("../visual-architecture/types").PageArchitecture;
  /** Traceabilidade prompt → decisão. */
  traceability: { decision: string; source: string; quote: string }[];
  recomposed: boolean;
};
