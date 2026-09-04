/**
 * NEXORA — PROJECT DESIGN TOKENS ENGINE V1.
 *
 * Transforma a CreativeDirection (direção artística) em tokens executáveis.
 * ÚNICA FONTE DE VERDADE VISUAL: quem precisa de decisão visual lê estes
 * tokens — nunca reinventa constantes locais.
 *
 * REGRA: nada aqui é aleatório. Tudo é derivado determinísticamente da
 * direção criativa, que por sua vez nasce do prompt.
 */
import type { CreativeDirection, VisualGenerationPlan } from "../visual-intent/types";
import type { VisualConstraints } from "../visual-intent/visual-constraints";
import { resolveTokensWithConstraints, isSerifFamily, type Substitution } from "./constraint-resolver";
import type {
  ContainerName,
  GridStrategy,
  HeroComposition,
  ImageRatioName,
  MotionProfile,
  ProjectDesignTokens,
  RadiusName,
  RhythmName,
  ShadowStrategy,
  CompositionAxis,
  SectionHeadVariant,
  SectionRole,
} from "./types";

export * from "./types";

/* ============================================================
 * Tabelas de TRADUÇÃO (direção → valor CSS).
 * Não são templates de nicho: são a régua física de cada decisão.
 * ============================================================ */

const CONTAINER_WIDTH: Record<ContainerName, string> = {
  compact: "min(880px, calc(100% - 40px))",
  editorial: "min(1020px, calc(100% - 48px))",
  standard: "min(1180px, calc(100% - 40px))",
  wide: "min(1360px, calc(100% - 56px))",
  ultrawide: "min(1560px, calc(100% - 64px))",
  "edge-to-edge": "100%",
};

const RHYTHM_PADDING: Record<RhythmName, string> = {
  dense: "clamp(32px, 3.5vw, 56px)",
  compact: "clamp(44px, 5vw, 72px)",
  balanced: "clamp(64px, 7vw, 104px)",
  airy: "clamp(88px, 10vw, 152px)",
  editorial: "clamp(96px, 11vw, 176px)",
  dramatic: "clamp(120px, 14vw, 220px)",
};

const RADIUS_PX: Record<RadiusName, number> = {
  none: 0,
  subtle: 4,
  medium: 12,
  rounded: 22,
  pill: 34,
};

const GRID_TEMPLATE: Record<GridStrategy, string> = {
  "single-column": "1fr",
  split: "1fr 1fr",
  asymmetric: "1.45fr 0.55fr",
  editorial: "0.62fr 1.38fr",
  masonry: "repeat(auto-fill, minmax(240px, 1fr))",
  "dense-grid": "repeat(auto-fit, minmax(210px, 1fr))",
  "wide-grid": "repeat(auto-fit, minmax(340px, 1fr))",
  stacked: "1fr",
  immersive: "minmax(0, 1fr)",
};

const IMAGE_RATIO: Record<ImageRatioName, string> = {
  portrait: "4 / 5",
  landscape: "3 / 2",
  square: "1 / 1",
  cinematic: "21 / 9",
  ultrawide: "32 / 9",
  free: "auto",
};

const MOTION_SPEC: Record<MotionProfile, { duration: number; easing: string; entrance: ProjectDesignTokens["motion"]["entrance"]; hover: ProjectDesignTokens["motion"]["hover"] }> = {
  none: { duration: 0, easing: "linear", entrance: "none", hover: "none" },
  subtle: { duration: 160, easing: "ease-out", entrance: "fade", hover: "tint" },
  smooth: { duration: 280, easing: "cubic-bezier(.22,.61,.36,1)", entrance: "rise", hover: "lift" },
  expressive: { duration: 420, easing: "cubic-bezier(.16,1,.3,1)", entrance: "reveal", hover: "scale" },
  dramatic: { duration: 720, easing: "cubic-bezier(.19,1,.22,1)", entrance: "reveal", hover: "scale" },
};

/* ============================================================
 * DERIVAÇÕES
 * ============================================================ */

function deriveContainer(d: CreativeDirection): ContainerName {
  if (d.composition === "immersive") return "edge-to-edge";
  if (d.composition === "editorial") return "editorial";
  if (d.composition === "asymmetric") return "ultrawide";
  if (d.composition === "grid") return "wide";
  if (d.density === "high") return "compact";
  if (d.density === "ultra-low") return "editorial";
  return "standard";
}

function deriveRhythm(d: CreativeDirection): RhythmName {
  if (d.density === "high") return "dense";
  if (d.rhythm === "staccato") return "compact";
  if (d.rhythm === "cinematic") return "dramatic";
  if (d.rhythm === "flowing") return d.composition === "editorial" ? "editorial" : "airy";
  if (d.density === "ultra-low") return "airy";
  return "balanced";
}

function deriveRadius(d: CreativeDirection): RadiusName {
  switch (d.componentStyle.radius) {
    case "none":
      return "none";
    case "sm":
      return "subtle";
    case "lg":
      return "rounded";
    case "xl":
      return "pill";
    default:
      return "medium";
  }
}

function deriveGrid(d: CreativeDirection): GridStrategy {
  if (d.composition === "immersive") return "immersive";
  if (d.composition === "asymmetric") return "asymmetric";
  if (d.composition === "editorial") return "editorial";
  if (d.composition === "grid") return d.density === "high" ? "dense-grid" : "wide-grid";
  if (d.composition === "stacked") return d.componentStyle.cards ? "wide-grid" : "stacked";
  if (d.hierarchy === "image-dominant") return "masonry";
  if (d.hierarchy === "product-dominant") return "dense-grid";
  return d.componentStyle.cards ? "wide-grid" : "single-column";
}

function deriveImageRatio(d: CreativeDirection): ImageRatioName {
  if (d.composition === "immersive" || d.rhythm === "cinematic") return "cinematic";
  if (d.hierarchy === "image-dominant") return "portrait";
  if (d.composition === "editorial") return "portrait";
  if (d.hierarchy === "product-dominant") return "square";
  if (d.composition === "grid") return "landscape";
  if (d.textToImageRatio >= 0.8) return "free";
  return "landscape";
}

function deriveMotionProfile(d: CreativeDirection): MotionProfile {
  switch (d.motion) {
    case "none":
      return "none";
    case "subtle":
      return "subtle";
    case "cinematic":
      return "dramatic";
    case "expressive":
      return d.rhythm === "staccato" ? "expressive" : "smooth";
    default:
      return "smooth";
  }
}

function deriveHero(d: CreativeDirection): HeroComposition {
  if (d.composition === "immersive") return "immersive";
  if (d.composition === "editorial") return "editorial";
  if (d.composition === "asymmetric") return "asymmetric";
  if (d.hierarchy === "type-dominant") return "typography-first";
  if (d.hierarchy === "image-dominant") return "image-first";
  if (d.hierarchy === "product-dominant") return "product";
  if (d.density === "ultra-low") return "minimal";
  return "split";
}

function deriveSectionHead(d: CreativeDirection): SectionHeadVariant {
  if (d.composition === "editorial") return "editorial";
  if (d.composition === "asymmetric") return "split";
  if (d.composition === "immersive") return "statement";
  if (d.rhythm === "staccato") return "numbered";
  if (d.density === "high") return "compact";
  if (d.density === "ultra-low") return "minimal";
  if (d.composition === "centered") return "centered";
  return "left";
}

const SHADOW_CSS: Record<ShadowStrategy, string> = {
  none: "none",
  subtle: "0 1px 2px rgba(0,0,0,.06)",
  soft: "0 10px 30px rgba(0,0,0,.08)",
  elevated: "0 18px 48px rgba(0,0,0,.14)",
  dramatic: "0 34px 90px rgba(0,0,0,.28)",
};

/** Sombra derivada da direção — nunca escolhida pelo renderer. */
function deriveShadow(d: CreativeDirection): ShadowStrategy {
  if (d.componentStyle.borders === "solid") return "none";
  if (d.motion === "none") return "subtle";
  if (d.composition === "immersive") return "dramatic";
  if (d.composition === "editorial") return "subtle";
  if (d.composition === "grid" && d.componentStyle.cards) return "elevated";
  if (!d.componentStyle.cards) return "none";
  return "soft";
}

function deriveAxis(d: CreativeDirection): CompositionAxis {
  if (d.composition === "asymmetric") return "asymmetric";
  if (d.composition === "editorial") return "editorial";
  if (d.composition === "immersive") return "edge";
  return "symmetric";
}

function deriveTypeScale(d: CreativeDirection) {
  const feel = d.typography.feel;
  const scale = d.typography.headingScale;
  // ESCALA DERIVADA DA INTENÇÃO — não existe um único clamp universal.
  const base = scale === "display" ? [46, 7.6, 96] : scale === "compact" ? [28, 3.2, 42] : [36, 5, 64];
  const feelMul = feel === "editorial" ? 1.08 : feel === "technical" ? 0.92 : feel === "humanist" ? 0.98 : 1.14;
  const densityMul = d.density === "high" ? 0.86 : d.density === "ultra-low" ? 1.18 : 1;
  const rhythmMul = d.rhythm === "staccato" ? 1.1 : d.rhythm === "cinematic" ? 1.16 : d.rhythm === "flowing" ? 1.02 : 1;
  const m = feelMul * densityMul * rhythmMul;
  const rnd = (n: number, step: number) => Math.round((n * m) / step) * step;
  const display = `clamp(${rnd(base[0], 2)}px, ${(base[1] * m).toFixed(1)}vw, ${rnd(base[2], 4)}px)`;
  const hb = scale === "display" ? [30, 4.4, 60] : scale === "compact" ? [21, 2.3, 29] : [25, 3.1, 40];
  const heading = `clamp(${rnd(hb[0], 1)}px, ${(hb[1] * m).toFixed(1)}vw, ${rnd(hb[2], 2)}px)`;
  const letterSpacing =
    feel === "editorial" ? "-0.025em" : feel === "technical" ? "0.01em" : feel === "geometric" ? "-0.015em" : "-0.005em";
  const displayLineHeight = scale === "display" ? 0.98 : feel === "editorial" ? 1.06 : 1.12;
  const bodyLineHeight = d.density === "high" ? 1.5 : d.density === "ultra-low" ? 1.8 : 1.65;
  const displayWeight = feel === "editorial" ? 600 : feel === "technical" ? 600 : 800;
  return { display, heading, letterSpacing, displayLineHeight, bodyLineHeight, displayWeight };
}

/**
 * BODY FONT — derivada do PLANO, nunca universal.
 * O par display/body é escolhido deterministicamente a partir da família de
 * display, do feel e da densidade. Inter é apenas mais uma opção do pool.
 */
const BODY_POOLS: Record<string, string[]> = {
  editorial: ["Newsreader", "Lora", "Work Sans", "Karla", "Source Serif 4"],
  geometric: ["DM Sans", "Figtree", "Manrope", "Inter", "Rubik"],
  humanist: ["Karla", "Nunito Sans", "Work Sans", "Figtree"],
  technical: ["IBM Plex Sans", "Barlow", "Roboto Mono", "Space Mono", "Archivo"],
};

function deriveBodyFamily(d: CreativeDirection): string {
  const pool = BODY_POOLS[d.typography.feel] ?? BODY_POOLS.geometric;
  const key = `${d.typography.family}|${d.typography.feel}|${d.density}|${d.composition}|${d.rhythm}`;
  const idx = Number.parseInt(hash(key), 36) % pool.length;
  const chosen = pool[idx];
  // body nunca repete literalmente a display (evita monotonia tipográfica).
  if (chosen.toLowerCase() === d.typography.family.toLowerCase()) return pool[(idx + 1) % pool.length];
  return chosen;
}

/** Fonte mono só quando a direção é técnica/tipográfica. */
function deriveMonoFamily(d: CreativeDirection): string | null {
  if (d.typography.feel === "technical") return "IBM Plex Mono";
  if (d.hierarchy === "type-dominant" && d.rhythm === "staccato") return "Space Mono";
  return null;
}

function hash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, "0");
}

/** Mistura determinística entre dois hex (ratio = peso da segunda cor). */
function mixHex(base: string, other: string, ratio: number): string {
  const parse = (h: string): [number, number, number] | null => {
    const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
    if (!m) return null;
    const n = parseInt(m[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = parse(base);
  const b = parse(other);
  if (!a || !b) return base;
  const t = Math.max(0, Math.min(1, ratio));
  const ch = (i: number) => Math.round(a[i]! * (1 - t) + b[i]! * t);
  return `#${[ch(0), ch(1), ch(2)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}



/* ============================================================
 * BUILDER
 * ============================================================ */

export type BuildTokensInput = {
  direction: CreativeDirection;
  /** Restrições visuais explícitas do usuário (V4) — obrigatórias. */
  constraints?: VisualConstraints;
  /** Seed determinística para substituições compatíveis. */
  seed?: string;
  /** Paleta travada (cor pedida no prompt) — sempre soberana sobre a derivada. */
  palette?: { bg: string; surface: string; text: string; muted: string; accent: string; accent2: string } | null;
};

export function buildProjectDesignTokens(input: BuildTokensInput): ProjectDesignTokens {
  const d = input.direction;
  const container = deriveContainer(d);
  const rhythm = deriveRhythm(d);
  const radiusName = deriveRadius(d);
  const gridStrategy = deriveGrid(d);
  const ratioName = deriveImageRatio(d);
  const profile = deriveMotionProfile(d);
  const type = deriveTypeScale(d);
  const shadowStrategy = deriveShadow(d);
  const motion = MOTION_SPEC[profile];

  const r = RADIUS_PX[radiusName];
  const buttonRadius =
    d.componentStyle.buttons === "pill" ? "999px" : d.componentStyle.buttons === "square" ? "0px" : `${Math.max(r, 6)}px`;

  const dark = d.colors.mode === "dark";
  const accent = input.palette?.accent ?? d.colors.accents[0] ?? (dark ? "#c9a227" : "#1d4ed8");
  // Nenhum site nasce branco puro: superfícies claras recebem tintura do acento.
  const tintedBg = mixHex("#ffffff", accent, 0.05);
  const tintedSurface = mixHex("#f4f5f7", accent, 0.09);
  const color = {
    background: input.palette?.bg ?? (dark ? mixHex("#0b0b0d", accent, 0.08) : tintedBg),
    surface: input.palette?.surface ?? (dark ? mixHex("#141417", accent, 0.1) : tintedSurface),
    foreground: input.palette?.text ?? (dark ? "#f5f5f6" : "#0f172a"),
    muted: input.palette?.muted ?? (dark ? "#a1a1aa" : "#4b5563"),
    accent,
    accent2: input.palette?.accent2 ?? d.colors.accents[1] ?? accent,
    border: "color-mix(in oklab, currentColor 12%, transparent)",
    mode: (dark ? "dark" : "light") as "light" | "dark",
  };


  const whitespace: ProjectDesignTokens["composition"]["whitespace"] =
    d.density === "ultra-low" ? "extreme" : d.density === "low" ? "generous" : d.density === "high" ? "tight" : "normal";

  const tokens: ProjectDesignTokens = {
    version: "NEXORA_PROJECT_DESIGN_TOKENS_V1",
    source: "creative-director",
    typography: {
      family: d.typography.family,
      displayFamily: d.typography.family,
      bodyFamily: deriveBodyFamily(d),
      monoFamily: deriveMonoFamily(d),
      displayWeight: type.displayWeight,
      bodyWeight: 400,
      displayScale: type.display,
      headingScale: type.heading,
      bodyScale: d.density === "high" ? "15px" : d.density === "ultra-low" ? "18px" : "16px",
      displayLineHeight: type.displayLineHeight,
      bodyLineHeight: type.bodyLineHeight,
      letterSpacing: type.letterSpacing,
      eyebrow: !(d.composition === "editorial" || d.density === "ultra-low" || d.hierarchy === "type-dominant"),
      uppercaseEyebrow: d.typography.feel !== "editorial",
    },
    layout: {
      container,
      containerWidth: CONTAINER_WIDTH[container],
      sectionRhythm: rhythm,
      sectionPadding: RHYTHM_PADDING[rhythm],
      density: d.density,
      gridStrategy,
      gridTemplate: GRID_TEMPLATE[gridStrategy],
      gridGap: d.density === "high" ? "16px" : d.density === "ultra-low" ? "48px" : "28px",
      contentWidth: d.composition === "editorial" ? "62ch" : d.density === "high" ? "78ch" : "70ch",
      textToImageRatio: d.textToImageRatio,
      sectionDivider: d.componentStyle.borders !== "none",
      bleed: container === "edge-to-edge",
    },
    shape: {
      radiusName,
      radius: `${r}px`,
      cardRadius: `${r}px`,
      buttonRadius,
      imageRadius: `${Math.round(r * (d.composition === "immersive" ? 0 : 1))}px`,
      borderStyle: d.componentStyle.borders,
      borderWidth: d.componentStyle.borders === "solid" ? "2px" : d.componentStyle.borders === "hairline" ? "1px" : "0px",
      shadowStrategy: shadowStrategy,
      shadow: SHADOW_CSS[shadowStrategy],
    },
    imagery: {
      ratioName,
      ratio: IMAGE_RATIO[ratioName],
      heroRatio: IMAGE_RATIO[ratioName === "free" ? "landscape" : ratioName],
      crop: d.hierarchy === "product-dominant" ? "contain" : "cover",
      position: d.composition === "editorial" ? "center top" : "center",
      treatment: d.imageTreatment,
      overlay:
        d.composition === "immersive"
          ? "linear-gradient(180deg, rgba(0,0,0,.15), rgba(0,0,0,.62))"
          : "none",
    },
    color,
    motion: { profile, ...motion },
    composition: {
      alignment: d.composition === "centered" || d.composition === "immersive" ? "center" : "left",
      axis: deriveAxis(d),
      heroComposition: deriveHero(d),
      sectionComposition: deriveSectionHead(d),
      asymmetry: d.composition === "asymmetric" ? 0.85 : d.composition === "editorial" ? 0.55 : 0.15,
      whitespace,
    },
    fingerprint: "",
  };

  // CONSTRAINT RESOLVER: nenhuma proibição do usuário pode sobreviver aqui.
  const resolved = resolveTokensWithConstraints(tokens, input.constraints, input.seed ?? d.typography.family);
  const out = resolved.tokens;
  out.constraintSubstitutions = resolved.substitutions;
  out.constraintFingerprint = input.constraints?.fingerprint ?? "vc_none";
  out.fingerprint = visualFingerprint(out);
  return out;
}

export type { Substitution };
export { isSerifFamily };

/** Tokens de projetos legados (sem plano visual). Nunca aplicados a projetos novos. */
export function legacyDesignTokens(
  palette?: BuildTokensInput["palette"],
  font?: string,
): ProjectDesignTokens {
  const base = buildProjectDesignTokens({
    palette,
    direction: {
      visualLanguage: "legacy",
      architecture: "legacy",
      rhythm: "steady",
      composition: "stacked",
      hierarchy: "balanced",
      typography: { headingScale: "large", family: font || "Inter", feel: "geometric" },
      colors: { mode: palette?.bg && /^#(f|e|d)/i.test(palette.bg) ? "light" : "dark", accents: [], surfaceStrategy: "legacy" },
      imageTreatment: "fotografia padrão",
      textToImageRatio: 0.6,
      density: "medium",
      componentStyle: { cards: true, borders: "hairline", radius: "md", buttons: "rounded", accent: "solid" },
      behavior: [],
      motion: "subtle",
      ctaStrategy: { strategy: "contact", intensity: "balanced", label: "Falar" },
      reasons: [],
    },
  });
  return { ...base, source: "legacy" };
}

/** Plano visual → tokens (atalho canônico). */
export function tokensFromVisualPlan(plan: VisualGenerationPlan, palette?: BuildTokensInput["palette"]): ProjectDesignTokens {
  return buildProjectDesignTokens({
    direction: plan.direction,
    palette,
    constraints: plan.interpretation.visualConstraints,
    seed: plan.fingerprint.hash,
  });
}

/* ============================================================
 * FINGERPRINT VISUAL (layout+type+shape+imagery+composition, NUNCA só cor)
 * ============================================================ */

export function visualFingerprintTokens(t: ProjectDesignTokens): string[] {
  return [
    `container:${t.layout.container}`,
    `rhythm:${t.layout.sectionRhythm}`,
    `density:${t.layout.density}`,
    `grid:${t.layout.gridStrategy}`,
    `content:${t.layout.contentWidth}`,
    `font:${t.typography.displayFamily}`,
    `body:${t.typography.bodyFamily}`,
    `scale:${t.typography.displayScale}`,
    `weight:${t.typography.displayWeight}`,
    `lh:${t.typography.displayLineHeight}`,
    `track:${t.typography.letterSpacing}`,
    `radius:${t.shape.radiusName}`,
    `button:${t.shape.buttonRadius}`,
    `border:${t.shape.borderStyle}`,
    `ratio:${t.imagery.ratioName}`,
    `crop:${t.imagery.crop}`,
    `overlay:${t.imagery.overlay === "none" ? "none" : "yes"}`,
    `hero:${t.composition.heroComposition}`,
    `head:${t.composition.sectionComposition}`,
    `align:${t.composition.alignment}`,
    `axis:${t.composition.axis}`,
    `shadow:${t.shape.shadowStrategy}`,
    `bleed:${t.layout.bleed ? "yes" : "no"}`,
    `white:${t.composition.whitespace}`,
    `motion:${t.motion.profile}`,
    `mono:${t.typography.monoFamily ?? "none"}`,
    `constraints:${t.constraintFingerprint ?? "vc_none"}`,
  ];
}

export function visualFingerprint(t: ProjectDesignTokens): string {
  return hash(visualFingerprintTokens(t).join("|"));
}

/** 0 = idênticos · 1 = totalmente diferentes. */
export function visualDistance(a: ProjectDesignTokens, b: ProjectDesignTokens): number {
  const ta = visualFingerprintTokens(a);
  const tb = visualFingerprintTokens(b);
  const diff = ta.reduce((acc, v, i) => acc + (v === tb[i] ? 0 : 1), 0);
  return diff / ta.length;
}

/* ============================================================
 * CSS EXECUTÁVEL
 * ============================================================ */

/** Variáveis CSS — o único canal por onde a direção vira estilo. */
export function tokensToCssVariables(t: ProjectDesignTokens): string {
  return [
    `--nx-container:${t.layout.containerWidth}`,
    `--nx-section-y:${t.layout.sectionPadding}`,
    `--nx-grid:${t.layout.gridTemplate}`,
    `--nx-grid-gap:${t.layout.gridGap}`,
    `--nx-content-width:${t.layout.contentWidth}`,
    `--nx-radius:${t.shape.radius}`,
    `--nx-card-radius:${t.shape.cardRadius}`,
    `--nx-button-radius:${t.shape.buttonRadius}`,
    `--nx-image-radius:${t.shape.imageRadius}`,
    `--nx-border-width:${t.shape.borderWidth}`,
    `--nx-shadow:${t.shape.shadow}`,
    `--nx-display-font:'${t.typography.displayFamily}',${isSerifFamily(t.typography.displayFamily) ? "Georgia,serif" : "system-ui,sans-serif"}`,
    `--nx-body-font:'${t.typography.bodyFamily}',system-ui,sans-serif`,
    ...(t.typography.monoFamily ? [`--nx-mono-font:'${t.typography.monoFamily}',ui-monospace,monospace`] : []),
    `--nx-display-scale:${t.typography.displayScale}`,
    `--nx-heading-scale:${t.typography.headingScale}`,
    `--nx-body-scale:${t.typography.bodyScale}`,
    `--nx-display-weight:${t.typography.displayWeight}`,
    `--nx-display-line-height:${t.typography.displayLineHeight}`,
    `--nx-body-line-height:${t.typography.bodyLineHeight}`,
    `--nx-letter-spacing:${t.typography.letterSpacing}`,
    `--nx-image-ratio:${t.imagery.ratio}`,
    `--nx-hero-ratio:${t.imagery.heroRatio}`,
    `--nx-image-fit:${t.imagery.crop}`,
    `--nx-image-position:${t.imagery.position}`,
    `--nx-motion-duration:${t.motion.duration}ms`,
    `--nx-motion-easing:${t.motion.easing}`,
    `--nx-bg:${t.color.background}`,
    `--nx-surface:${t.color.surface}`,
    `--nx-text:${t.color.foreground}`,
    `--nx-muted:${t.color.muted}`,
    `--nx-accent:${t.color.accent}`,
    `--nx-accent2:${t.color.accent2}`,
    `--nx-line:${t.color.border}`,
  ].join(";");
}

/**
 * CSS de projeto (não-`!important`): estabelece a direção como DEFAULT.
 * Qualquer CSS autoral do gerador continua podendo sobrescrever — o objetivo é
 * dar autoridade à direção, não criar uma nova prisão.
 */
export function tokensToProjectCss(t: ProjectDesignTokens): string {
  const divider = t.layout.sectionDivider
    ? `section + section{border-top:var(--nx-border-width) solid var(--nx-line)}`
    : "";
  const eyebrow = t.typography.eyebrow
    ? `.nx-eyebrow,.eyebrow,.stag{display:inline-block;margin-bottom:14px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:${t.typography.uppercaseEyebrow ? "uppercase" : "none"};color:var(--nx-accent)}`
    : `.nx-eyebrow,.eyebrow,.stag{display:none}`;
  const entrance =
    t.motion.entrance === "none"
      ? `*,*::before,*::after{animation:none!important;transition:none!important}`
      : `[data-reveal]{transition:opacity var(--nx-motion-duration) var(--nx-motion-easing),transform var(--nx-motion-duration) var(--nx-motion-easing)}`;
  return `:root{${tokensToCssVariables(t)}}
body{font-family:var(--nx-body-font);font-size:var(--nx-body-scale);line-height:var(--nx-body-line-height)}
section{padding:var(--nx-section-y) 20px}
section > *{max-width:var(--nx-container);margin-left:auto;margin-right:auto}
h1,h2{font-family:var(--nx-display-font);font-weight:var(--nx-display-weight);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing)}
h1{font-size:var(--nx-display-scale)}
h2{font-size:var(--nx-heading-scale)}
p{max-width:var(--nx-content-width);line-height:var(--nx-body-line-height)}
img,picture,figure{border-radius:var(--nx-image-radius);max-width:100%;height:auto}
[class*="grid"],.cards,.gallery{gap:var(--nx-grid-gap)}
.nx-card,[class*="card"]{border-radius:var(--nx-card-radius);box-shadow:var(--nx-shadow)}
button,.btn,[class*="btn"],a[role="button"]{border-radius:var(--nx-button-radius)}
${divider}
${eyebrow}
${entrance}`;
}

/** Ritmo por seção: tokens + papel da seção (não é py fixo universal). */
export function sectionPaddingFor(t: ProjectDesignTokens, role: SectionRole | undefined): string {
  const base = t.layout.sectionPadding;
  const importance = role?.importance ?? (role?.conversionRole === "primary" ? "high" : "medium");
  const kind = (role?.kind ?? "").toLowerCase();
  if (kind === "footer" || kind === "banner") return "clamp(24px, 3vw, 48px)";
  if (importance === "high" || kind === "hero") return `calc(${base} * 1.35)`;
  if (importance === "low") return `calc(${base} * 0.6)`;
  return base;
}

/** Ratio por PAPEL da imagem, não por nicho. */
export function imageRatioForRole(t: ProjectDesignTokens, role: SectionRole | undefined): string {
  const kind = (role?.kind ?? "").toLowerCase();
  const purpose = (role?.purpose ?? "").toLowerCase();
  if (kind === "hero") return t.imagery.heroRatio;
  if (/galeria|gallery|portfolio|portf/.test(`${kind} ${purpose}`)) return t.imagery.ratio;
  if (/produto|product|catalog/.test(`${kind} ${purpose}`)) return "1 / 1";
  if (/banner|immersive|背景|background/.test(`${kind} ${purpose}`)) return "21 / 9";
  return t.imagery.ratio;
}
