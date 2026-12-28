/**
 * NEXORA — VISUAL ARCHITECTURE ENGINE (contratos).
 *
 * Representação intermediária entre a INTERPRETAÇÃO DO PROMPT e a GERAÇÃO.
 * Aqui se decide COMO o site é organizado antes de qualquer componente existir.
 * Referências de alta qualidade viram PRINCÍPIOS — nunca template.
 */

export type LayoutPattern =
  | "split_content_media"
  | "editorial_single_column"
  | "full_bleed_media"
  | "cards_grid"
  | "alternating_rows"
  | "stat_band"
  | "gallery_mosaic"
  | "list_detail"
  | "centered_statement"
  | "media_overlay_panel";

export type MediaRole =
  | "none"
  | "hero"
  | "editorial"
  | "product"
  | "environment"
  | "team"
  | "gallery"
  | "context"
  | "decorative";

export type SectionPriority = "critical" | "high" | "medium" | "low";
export type SectionDensity = "low" | "medium" | "high";
export type CtaRelevance = "primary" | "secondary" | "none";

export type MobileBehavior =
  | "stack"
  | "carousel"
  | "collapse"
  | "hide_secondary"
  | "reorder_cta_first"
  | "reduce_content";

export type RhythmToken =
  | "TEXT"
  | "IMAGE"
  | "TEXT_IMAGE"
  | "CARDS"
  | "VISUAL_FEATURE"
  | "STATS"
  | "GALLERY"
  | "CTA"
  | "FOOTER";

export type ReferenceInfluence = "none" | "subtle" | "moderate" | "strong";

export type SectionPurposeSpec = {
  sectionType: string;
  purpose: string;
  businessGoal: string;
  contentRole: string;
  visualRole: string;
  priority: SectionPriority;
  density: SectionDensity;
  recommendedLayout: LayoutPattern;
  recommendedMedia: MediaRole;
  ctaRelevance: CtaRelevance;
  mobileBehavior: MobileBehavior;
  rhythm: RhythmToken;
  /** true quando veio de pedido explícito do usuário (nunca pode ser removida). */
  explicit: boolean;
  why: string;
};

export type PageArchitecture = {
  version: "NEXORA_VISUAL_ARCHITECTURE_V1";
  identity: { brand: string; niche: string; positioning: string; audience: string };
  objective: { primary: string; conversion: string; ctaLabel: string };
  visualDirection: {
    composition: string;
    rhythm: string;
    hierarchy: string;
    density: string;
    textToImageRatio: number;
  };
  navigation: { strategy: string; items: string[] };
  sections: SectionPurposeSpec[];
  conversionPath: string[];
  visualRhythm: RhythmToken[];
  footerStrategy: { kind: string; blocks: string[] };
  referenceInfluence: ReferenceInfluence;
  responsive: { desktop: string; tablet: string; mobile: string };
  validation: ArchitectureValidation;
};

export type ArchitectureIssue = {
  code: string;
  severity: "critical" | "warning";
  message: string;
};

export type ArchitectureValidation = {
  ok: boolean;
  score: number;
  attempts: number;
  issues: ArchitectureIssue[];
  checked: string[];
};
