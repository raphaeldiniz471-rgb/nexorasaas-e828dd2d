/**
 * NEXORA — PROJECT DESIGN TOKENS (contrato executável).
 *
 * A direção artística do Creative Director deixa de ser apenas prosa: vira
 * DADO EXECUTÁVEL que controla CSS, layout, tipografia, forma, imagem e motion
 * até o resultado final (HTML/DOM).
 *
 * Cadeia oficial:
 *   PROMPT → INTENT → CREATIVE DIRECTOR → PROJECT DESIGN TOKENS →
 *   ARCHITECTURE DIRECTOR → BLUEPRINT → RENDERER → CSS/DOM
 */

export type ContainerName = "compact" | "standard" | "wide" | "ultrawide" | "edge-to-edge" | "editorial";
export type RhythmName = "compact" | "balanced" | "airy" | "editorial" | "dramatic" | "dense";
export type RadiusName = "none" | "subtle" | "medium" | "rounded" | "pill";
export type GridStrategy =
  | "single-column"
  | "split"
  | "asymmetric"
  | "editorial"
  | "masonry"
  | "dense-grid"
  | "wide-grid"
  | "stacked"
  | "immersive";
export type ImageRatioName = "portrait" | "landscape" | "square" | "cinematic" | "ultrawide" | "free";
export type ShadowStrategy = "none" | "subtle" | "soft" | "elevated" | "dramatic";
export type CompositionAxis = "symmetric" | "asymmetric" | "edge" | "editorial";
export type MotionProfile = "none" | "subtle" | "smooth" | "expressive" | "dramatic";
export type HeroComposition =
  | "immersive"
  | "editorial"
  | "split"
  | "asymmetric"
  | "minimal"
  | "product"
  | "image-first"
  | "typography-first";
export type SectionHeadVariant =
  | "minimal"
  | "editorial"
  | "centered"
  | "left"
  | "split"
  | "numbered"
  | "statement"
  | "visual"
  | "compact";

export type ProjectDesignTokens = {
  version: "NEXORA_PROJECT_DESIGN_TOKENS_V1";
  /** creative-director = derivado do plano visual; legacy = projeto antigo sem plano. */
  source: "creative-director" | "legacy";

  typography: {
    family: string;
    displayFamily: string;
    bodyFamily: string;
    /** definida apenas quando a direção pede tratamento técnico/tipográfico */
    monoFamily?: string | null;
    displayWeight: number;
    bodyWeight: number;
    /** clamp() pronto para CSS. */
    displayScale: string;
    headingScale: string;
    bodyScale: string;
    displayLineHeight: number;
    bodyLineHeight: number;
    letterSpacing: string;
    /** eyebrow é decisão de direção, não obrigação universal. */
    eyebrow: boolean;
    uppercaseEyebrow: boolean;
  };

  layout: {
    container: ContainerName;
    containerWidth: string;
    sectionRhythm: RhythmName;
    sectionPadding: string;
    density: "ultra-low" | "low" | "medium" | "high";
    gridStrategy: GridStrategy;
    gridTemplate: string;
    gridGap: string;
    contentWidth: string;
    textToImageRatio: number;
    sectionDivider: boolean;
    /** V6 — quando true, as seções sangram até a borda da viewport. */
    bleed: boolean;
  };

  shape: {
    radiusName: RadiusName;
    radius: string;
    cardRadius: string;
    buttonRadius: string;
    imageRadius: string;
    borderStyle: "none" | "hairline" | "solid";
    borderWidth: string;
    /** V6 — sombra é decisão do plano, nunca do renderer. */
    shadowStrategy: ShadowStrategy;
    shadow: string;
  };

  imagery: {
    ratioName: ImageRatioName;
    ratio: string;
    heroRatio: string;
    crop: "cover" | "contain";
    position: string;
    treatment: string;
    overlay: string;
  };

  color: {
    background: string;
    surface: string;
    foreground: string;
    muted: string;
    accent: string;
    accent2: string;
    border: string;
    mode: "light" | "dark";
  };

  motion: {
    profile: MotionProfile;
    duration: number;
    easing: string;
    entrance: "none" | "fade" | "rise" | "reveal";
    hover: "none" | "tint" | "lift" | "scale";
  };

  composition: {
    alignment: "left" | "center" | "right";
    /** V6 — eixo compositivo (simétrico, assimétrico, sangrado, editorial). */
    axis: CompositionAxis;
    heroComposition: HeroComposition;
    sectionComposition: SectionHeadVariant;
    asymmetry: number;
    whitespace: "tight" | "normal" | "generous" | "extreme";
  };

  /** Hash determinístico de layout+tipografia+forma+imagem+composição (nunca só cor). */
  fingerprint: string;
  /** Hash das restrições visuais do usuário aplicadas (V4). */
  constraintFingerprint?: string;
  /** Decisões substituídas para respeitar restrições do usuário (V4). */
  constraintSubstitutions?: Array<{ field: string; from: string; to: string; reason: string }>;
};

/** Papel semântico de uma seção (vem do blueprint do Architecture Director). */
export type SectionRole = {
  kind?: string;
  purpose?: string;
  conversionRole?: string;
  importance?: "low" | "medium" | "high";
};
