/**
 * NEXORA — VISUAL CONSTRAINT RESOLVER (V4).
 *
 *   plan → tokens → CONSTRAINT RESOLVER → tokens VÁLIDOS
 *
 * Nenhuma restrição do usuário pode ser ignorada. Quando uma decisão derivada
 * é incompatível com a restrição, ela é SUBSTITUÍDA por uma alternativa
 * compatível (nunca simplesmente descartada) e a substituição fica registrada.
 */
import type { VisualConstraints } from "../visual-intent/visual-constraints";
import type { ProjectDesignTokens } from "./types";

export type Substitution = { field: string; from: string; to: string; reason: string };

const SERIF_FAMILIES = [
  "playfair display",
  "fraunces",
  "instrument serif",
  "newsreader",
  "georgia",
  "lora",
  "cormorant",
  "dm serif display",
  "libre baskerville",
  "abril fatface",
  "times",
];

const GEOMETRIC_POOL = ["Space Grotesk", "Sora", "Outfit", "Manrope", "Archivo", "Syne"];
const SERIF_POOL = ["Playfair Display", "Fraunces", "Instrument Serif", "Newsreader"];
const SANS_BODY_POOL = ["Work Sans", "Figtree", "IBM Plex Sans", "Karla", "Rubik", "Barlow", "DM Sans"];

export function isSerifFamily(family: string): boolean {
  const f = (family || "").toLowerCase();
  return SERIF_FAMILIES.some((s) => f.includes(s)) || /\bserif\b/.test(f);
}

function pick(pool: string[], seed: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return pool[h % pool.length];
}

const RHYTHM_PADDING: Record<string, string> = {
  dense: "clamp(32px, 3.5vw, 56px)",
  compact: "clamp(44px, 5vw, 72px)",
  balanced: "clamp(64px, 7vw, 104px)",
  airy: "clamp(88px, 10vw, 152px)",
  editorial: "clamp(96px, 11vw, 176px)",
  dramatic: "clamp(120px, 14vw, 220px)",
};

const MOTION_SPEC: Record<string, ProjectDesignTokens["motion"]> = {
  none: { profile: "none", duration: 0, easing: "linear", entrance: "none", hover: "none" },
  subtle: { profile: "subtle", duration: 160, easing: "ease-out", entrance: "fade", hover: "tint" },
  smooth: { profile: "smooth", duration: 280, easing: "cubic-bezier(.22,.61,.36,1)", entrance: "rise", hover: "lift" },
  expressive: { profile: "expressive", duration: 420, easing: "cubic-bezier(.16,1,.3,1)", entrance: "reveal", hover: "scale" },
  dramatic: { profile: "dramatic", duration: 720, easing: "cubic-bezier(.19,1,.22,1)", entrance: "reveal", hover: "scale" },
};

export type ResolveResult = { tokens: ProjectDesignTokens; substitutions: Substitution[] };

export function resolveTokensWithConstraints(
  input: ProjectDesignTokens,
  constraints: VisualConstraints | undefined,
  seed = "",
): ResolveResult {
  const subs: Substitution[] = [];
  if (!constraints || !constraints.tokens.length) return { tokens: input, substitutions: subs };

  const t: ProjectDesignTokens = {
    ...input,
    typography: { ...input.typography },
    layout: { ...input.layout },
    shape: { ...input.shape },
    imagery: { ...input.imagery },
    color: { ...input.color },
    motion: { ...input.motion },
    composition: { ...input.composition },
  };
  const sub = (field: string, from: string | number, to: string | number, reason: string) => {
    if (String(from) === String(to)) return;
    subs.push({ field, from: String(from), to: String(to), reason });
  };
  const req = (dim: keyof VisualConstraints, v: string) =>
    Array.isArray((constraints[dim] as { required?: string[] })?.required) &&
    (constraints[dim] as { required: string[] }).required.includes(v);
  const forb = (dim: keyof VisualConstraints, v: string) =>
    Array.isArray((constraints[dim] as { forbidden?: string[] })?.forbidden) &&
    (constraints[dim] as { forbidden: string[] }).forbidden.includes(v);

  /* ── TIPOGRAFIA ─────────────────────────────────────────────────────── */
  if (forb("typography", "serif")) {
    if (isSerifFamily(t.typography.displayFamily)) {
      const to = pick(GEOMETRIC_POOL, `${seed}:${t.typography.displayFamily}`);
      sub("typography.displayFamily", t.typography.displayFamily, to, "serif proibido pelo usuário");
      t.typography.displayFamily = to;
      t.typography.family = to;
    }
    if (isSerifFamily(t.typography.bodyFamily)) {
      const to = pick(SANS_BODY_POOL, `${seed}:body:${t.typography.bodyFamily}`);
      sub("typography.bodyFamily", t.typography.bodyFamily, to, "serif proibido pelo usuário");
      t.typography.bodyFamily = to;
    }
  }
  if (req("typography", "serif") && !isSerifFamily(t.typography.displayFamily)) {
    const to = pick(SERIF_POOL, `${seed}:${t.typography.displayFamily}`);
    sub("typography.displayFamily", t.typography.displayFamily, to, "serif exigido pelo usuário");
    t.typography.displayFamily = to;
    t.typography.family = to;
  }
  if (req("typography", "geometric")) {
    if (isSerifFamily(t.typography.displayFamily)) {
      const to = pick(GEOMETRIC_POOL, `${seed}:geo:${t.typography.displayFamily}`);
      sub("typography.displayFamily", t.typography.displayFamily, to, "tipografia geométrica exigida");
      t.typography.displayFamily = to;
      t.typography.family = to;
    }
    if (t.typography.displayWeight < 700) {
      sub("typography.displayWeight", t.typography.displayWeight, 800, "tipografia geométrica dominante exigida");
      t.typography.displayWeight = 800;
    }
    if (!/clamp\(\s*4[0-9]|clamp\(\s*[5-9][0-9]/.test(t.typography.displayScale)) {
      sub("typography.displayScale", t.typography.displayScale, "clamp(48px, 8vw, 108px)", "tipografia dominante exigida");
      t.typography.displayScale = "clamp(48px, 8vw, 108px)";
      t.typography.headingScale = "clamp(30px, 4.4vw, 60px)";
    }
  }

  /* ── FORMA ──────────────────────────────────────────────────────────── */
  const wantsSharp = req("shape", "sharp") || forb("shape", "rounded") || forb("shape", "pill");
  if (wantsSharp) {
    if (t.shape.radiusName !== "none") sub("shape.radiusName", t.shape.radiusName, "none", "componentes retangulares exigidos / arredondamento proibido");
    t.shape.radiusName = "none";
    t.shape.radius = "0px";
    t.shape.cardRadius = "0px";
    t.shape.buttonRadius = "0px";
    t.shape.imageRadius = "0px";
  } else if (req("shape", "rounded") && t.shape.radiusName === "none") {
    sub("shape.radiusName", "none", "rounded", "cantos arredondados exigidos");
    t.shape.radiusName = "rounded";
    t.shape.radius = "22px";
    t.shape.cardRadius = "22px";
    t.shape.buttonRadius = "22px";
    t.shape.imageRadius = "22px";
  }
  if (forb("shape", "soft-shadow")) t.shape.borderStyle = t.shape.borderStyle === "none" ? "hairline" : t.shape.borderStyle;

  /* ── DENSIDADE / RITMO / GRID ───────────────────────────────────────── */
  const wantsDense = req("density", "dense") || req("composition", "dense-grid") || forb("composition", "extreme-whitespace");
  const wantsAiry = req("density", "airy") || req("composition", "extreme-whitespace");
  if (wantsDense && !req("composition", "extreme-whitespace")) {
    if (t.layout.density !== "high") sub("layout.density", t.layout.density, "high", "densidade alta exigida / whitespace excessivo proibido");
    t.layout.density = "high";
    t.composition.whitespace = "tight";
    if (t.layout.sectionRhythm === "editorial" || t.layout.sectionRhythm === "dramatic" || t.layout.sectionRhythm === "airy") {
      sub("layout.sectionRhythm", t.layout.sectionRhythm, "dense", "ritmo arejado incompatível com densidade exigida");
      t.layout.sectionRhythm = "dense";
    }
    t.layout.sectionPadding = RHYTHM_PADDING[t.layout.sectionRhythm] ?? t.layout.sectionPadding;
    t.layout.gridGap = "16px";
    t.typography.bodyScale = "15px";
    t.typography.bodyLineHeight = 1.5;
    if (t.layout.container === "editorial" || t.layout.container === "compact") {
      sub("layout.container", t.layout.container, "wide", "grid denso exige área útil maior");
      t.layout.container = "wide";
      t.layout.containerWidth = "min(1360px, calc(100% - 56px))";
    }
  }
  if (wantsAiry && !wantsDense) {
    if (t.layout.density !== "ultra-low") sub("layout.density", t.layout.density, "ultra-low", "whitespace extremo exigido");
    t.layout.density = "ultra-low";
    t.composition.whitespace = "extreme";
    t.layout.sectionRhythm = t.layout.sectionRhythm === "dense" || t.layout.sectionRhythm === "compact" ? "dramatic" : t.layout.sectionRhythm;
    t.layout.sectionPadding = RHYTHM_PADDING[t.layout.sectionRhythm] ?? t.layout.sectionPadding;
    t.layout.gridGap = "48px";
  }
  if (req("composition", "dense-grid")) {
    if (t.layout.gridStrategy !== "dense-grid") sub("layout.gridStrategy", t.layout.gridStrategy, "dense-grid", "grid denso exigido");
    t.layout.gridStrategy = "dense-grid";
    t.layout.gridTemplate = "repeat(auto-fit, minmax(210px, 1fr))";
  }
  if (req("composition", "asymmetric")) {
    t.composition.asymmetry = 0.85;
    if (t.composition.axis !== "asymmetric") {
      sub("composition.axis", t.composition.axis, "asymmetric", "eixo assimétrico exigido");
      t.composition.axis = "asymmetric";
    }
    if (t.composition.alignment === "center") {
      sub("composition.alignment", "center", "left", "composição assimétrica exigida");
      t.composition.alignment = "left";
    }
    if (!req("composition", "dense-grid") && (t.layout.gridStrategy === "single-column" || t.layout.gridStrategy === "stacked")) {
      sub("layout.gridStrategy", t.layout.gridStrategy, "asymmetric", "composição assimétrica exigida");
      t.layout.gridStrategy = "asymmetric";
      t.layout.gridTemplate = "1.45fr 0.55fr";
    }
    if (t.composition.heroComposition === "minimal" || t.composition.heroComposition === "split") {
      sub("composition.heroComposition", t.composition.heroComposition, "asymmetric", "composição assimétrica exigida");
      t.composition.heroComposition = "asymmetric";
    }
  }
  /* ── SOMBRA (V6) ────────────────────────────────────────────────────── */
  if (forb("shadow", "shadow") || forb("shadow", "dramatic-shadow")) {
    if (t.shape.shadowStrategy !== "none") {
      sub("shape.shadowStrategy", t.shape.shadowStrategy, "none", "sombras proibidas pelo usuário");
      t.shape.shadowStrategy = "none";
      t.shape.shadow = "none";
    }
  } else if (req("shadow", "dramatic-shadow")) {
    if (t.shape.shadowStrategy !== "dramatic") {
      sub("shape.shadowStrategy", t.shape.shadowStrategy, "dramatic", "sombras dramáticas exigidas");
      t.shape.shadowStrategy = "dramatic";
      t.shape.shadow = "0 34px 90px rgba(0,0,0,.28)";
    }
  } else if (req("shadow", "shadow") && t.shape.shadowStrategy === "none") {
    sub("shape.shadowStrategy", "none", "soft", "sombra exigida pelo usuário");
    t.shape.shadowStrategy = "soft";
    t.shape.shadow = "0 10px 30px rgba(0,0,0,.08)";
  }

  /* ── CONTAINER / SANGRIA (V6) ───────────────────────────────────────── */
  if (req("container", "full-bleed")) {
    if (t.layout.container !== "edge-to-edge") {
      sub("layout.container", t.layout.container, "edge-to-edge", "layout de borda a borda exigido");
      t.layout.container = "edge-to-edge";
      t.layout.containerWidth = "100%";
    }
    t.layout.bleed = true;
    t.shape.imageRadius = "0px";
    if (t.composition.axis === "symmetric") {
      sub("composition.axis", "symmetric", "edge", "sangria exigida");
      t.composition.axis = "edge";
    }
  } else if (req("container", "boxed") && t.layout.container === "edge-to-edge") {
    sub("layout.container", "edge-to-edge", "standard", "container contido exigido");
    t.layout.container = "standard";
    t.layout.containerWidth = "min(1180px, calc(100% - 40px))";
    t.layout.bleed = false;
  }
  if (req("composition", "editorial-grid")) {
    if (t.layout.gridStrategy !== "editorial") {
      sub("layout.gridStrategy", t.layout.gridStrategy, "editorial", "grid editorial exigido");
      t.layout.gridStrategy = "editorial";
      t.layout.gridTemplate = "repeat(12, minmax(0, 1fr))";
    }
    t.composition.axis = "editorial";
  }

  if (forb("composition", "centered") && t.composition.alignment === "center") {
    sub("composition.alignment", "center", "left", "layout centralizado proibido");
    t.composition.alignment = "left";
  }
  if (forb("composition", "editorial") && t.composition.heroComposition === "editorial") {
    sub("composition.heroComposition", "editorial", "asymmetric", "composição editorial proibida");
    t.composition.heroComposition = "asymmetric";
    t.composition.sectionComposition = "split";
  }
  if (req("composition", "editorial")) {
    t.composition.sectionComposition = t.composition.sectionComposition === "centered" ? "editorial" : t.composition.sectionComposition;
  }

  /* ── MOTION ─────────────────────────────────────────────────────────── */
  if (forb("motion", "motion")) {
    if (t.motion.profile !== "none") sub("motion.profile", t.motion.profile, "none", "animação proibida pelo usuário");
    t.motion = { ...MOTION_SPEC.none };
  } else if (req("motion", "cinematic-motion")) {
    if (t.motion.profile !== "dramatic") sub("motion.profile", t.motion.profile, "dramatic", "motion cinematográfico exigido");
    t.motion = { ...MOTION_SPEC.dramatic };
  } else if (req("motion", "strong-motion")) {
    if (t.motion.profile !== "expressive") sub("motion.profile", t.motion.profile, "expressive", "motion forte exigido");
    t.motion = { ...MOTION_SPEC.expressive };
  } else if (req("motion", "calm-motion")) {
    if (t.motion.profile !== "subtle") sub("motion.profile", t.motion.profile, "subtle", "motion calmo exigido");
    t.motion = { ...MOTION_SPEC.subtle };
  }

  /* ── IMAGERY ────────────────────────────────────────────────────────── */
  if (req("imagery", "full-bleed")) {
    if (t.imagery.ratioName !== "cinematic") sub("imagery.ratioName", t.imagery.ratioName, "cinematic", "imagem full-bleed exigida");
    t.imagery.ratioName = "cinematic";
    t.imagery.ratio = "21 / 9";
    t.imagery.heroRatio = "21 / 9";
    t.imagery.crop = "cover";
    t.shape.imageRadius = "0px";
  }
  if (forb("imagery", "images")) {
    t.imagery.ratio = "auto";
    t.imagery.heroRatio = "auto";
    t.imagery.treatment = "sem fotografia — composição por tipografia, cor e espaço";
  }
  if (forb("color", "gradient") && t.imagery.overlay !== "none") {
    sub("imagery.overlay", t.imagery.overlay, "none", "gradiente proibido pelo usuário");
    t.imagery.overlay = "none";
  }
  if (forb("color", "dark") && t.color.mode === "dark") {
    sub("color.mode", "dark", "light", "fundo escuro recusado");
    t.color.mode = "light";
    t.color.background = "#ffffff";
    t.color.surface = "#f6f7f9";
    t.color.foreground = "#0f172a";
    t.color.muted = "#4b5563";
  }

  return { tokens: t, substitutions: subs };
}
