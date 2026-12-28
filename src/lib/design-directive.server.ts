/**
 * NEXORA V3.0 — DESIGN DIRECTIVE ENGINE
 *
 * Traduz USER > NICHE > WEBSITE TYPE > DEFAULT numa direção visual executável.
 * Não é template: é um conjunto de decisões com proveniência auditável, que os
 * compositores e o renderer consomem (tokens, políticas de card, ritmo, imagem).
 *
 * Nada aqui altera Requirement Extraction, Master Document ou Architecture Contract.
 */

export type ColorMode = "dark" | "light" | "contextual";
export type DensityMode = "compact" | "balanced" | "airy";
export type RadiusPolicy = "none" | "subtle" | "soft" | "pill";
export type CardPolicy = "avoid" | "sparing" | "structural";
export type ImageryPolicy = "none" | "supporting" | "led";
export type EmphasisMode = "typographic" | "visual" | "product" | "data";

export type Provenance = "user" | "niche" | "websiteType" | "default";

export type DirectiveField<T> = { value: T; source: Provenance; reason: string };

export type TypeScale = {
  display: number; h1: number; h2: number; h3: number; body: number; label: number;
  lineHeightTight: number; lineHeightBody: number; trackingDisplay: number; measureCh: number;
};

export type SpacingScale = {
  base: number;
  steps: number[];
  sectionY: number;
  blockGap: number;
  containerMax: number;
  gutter: number;
};

export type DesignDirective = {
  colorMode: DirectiveField<ColorMode>;
  emphasis: DirectiveField<EmphasisMode>;
  density: DirectiveField<DensityMode>;
  radius: DirectiveField<RadiusPolicy>;
  cards: DirectiveField<CardPolicy>;
  imagery: DirectiveField<ImageryPolicy>;
  motion: DirectiveField<"still" | "subtle" | "expressive">;
  accentUse: DirectiveField<"rare" | "functional" | "expressive">;
  typography: TypeScale;
  spacing: SpacingScale;
  /** Palavras de estilo detectadas na instrução do usuário. */
  userStyleSignals: string[];
  /** Restrições visuais negativas explícitas do usuário (ex.: "sem bordas arredondadas"). */
  visualProhibitions: string[];
  websiteType: string;
  niche: string;
  rationale: string[];
};

const deaccent = (t: string) =>
  String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const NEG = /\b(nao|nunca|sem|evite|evitar|nada de|proibido|remova|retire|zero)\b/;

const STYLE_TERMS: Array<{ key: string; terms: string[] }> = [
  { key: "minimal", terms: ["minimalista", "minimal", "clean", "enxuto", "sobrio"] },
  { key: "luxury", terms: ["luxuoso", "luxo", "premium", "sofisticado", "exclusivo", "high end"] },
  { key: "modern", terms: ["moderno", "contemporaneo", "atual"] },
  { key: "dark", terms: ["dark", "escuro", "modo escuro", "noturno"] },
  { key: "light", terms: ["claro", "light", "clean e claro", "modo claro"] },
  { key: "editorial", terms: ["editorial", "revista", "tipografico", "magazine"] },
  { key: "colorful", terms: ["colorido", "vibrante", "cores fortes", "energetico"] },
  { key: "corporate", terms: ["corporativo", "institucional serio", "formal"] },
  { key: "playful", terms: ["divertido", "descontraido", "jovem"] },
  { key: "brutalist", terms: ["brutalista", "raw", "cru"] },
];

const NEGATIVE_VISUALS: Array<{ key: string; terms: string[] }> = [
  { key: "rounded", terms: ["borda arredondada", "bordas arredondadas", "cantos arredondados", "rounded"] },
  { key: "gradient", terms: ["gradiente", "degrade"] },
  { key: "shadow", terms: ["sombra", "sombras", "box shadow"] },
  { key: "glass", terms: ["glassmorphism", "vidro", "blur"] },
  { key: "cards", terms: ["cards", "cartoes", "caixinhas"] },
  { key: "animation", terms: ["animacao", "animacoes", "movimento"] },
  { key: "images", terms: ["imagens", "fotos", "banco de imagens"] },
];

/** Perfil estético por nicho (não estilo único: intenção de linguagem visual). */
const NICHE_PROFILE: Record<string, Partial<Record<"colorMode" | "emphasis" | "imagery" | "cards" | "density" | "radius", string>>> = {
  restaurante: { colorMode: "dark", emphasis: "visual", imagery: "led", cards: "sparing", density: "airy" },
  gastronomia: { colorMode: "dark", emphasis: "visual", imagery: "led", cards: "sparing" },
  barbearia: { colorMode: "dark", emphasis: "visual", imagery: "led", cards: "avoid", radius: "none" },
  salao: { colorMode: "light", emphasis: "visual", imagery: "led", cards: "sparing" },
  clinica: { colorMode: "light", emphasis: "typographic", imagery: "supporting", cards: "structural", density: "airy", radius: "soft" },
  saude: { colorMode: "light", emphasis: "typographic", imagery: "supporting", cards: "structural" },
  advogado: { colorMode: "light", emphasis: "typographic", imagery: "none", cards: "sparing", radius: "subtle" },
  academia: { colorMode: "dark", emphasis: "visual", imagery: "led", cards: "sparing", density: "compact" },
  ecommerce: { colorMode: "light", emphasis: "product", imagery: "led", cards: "structural", density: "compact" },
  imobiliaria: { colorMode: "light", emphasis: "visual", imagery: "led", cards: "structural" },
  arquitetura: { colorMode: "light", emphasis: "visual", imagery: "led", cards: "avoid", density: "airy", radius: "none" },
  fotografia: { colorMode: "dark", emphasis: "visual", imagery: "led", cards: "avoid", radius: "none" },
  educacao: { colorMode: "light", emphasis: "typographic", imagery: "supporting", cards: "structural" },
  tecnologia: { colorMode: "dark", emphasis: "product", imagery: "supporting", cards: "sparing" },
  saas: { colorMode: "dark", emphasis: "product", imagery: "supporting", cards: "sparing" },
  pet: { colorMode: "light", emphasis: "visual", imagery: "led", cards: "structural", radius: "pill" },
  consultoria: { colorMode: "light", emphasis: "typographic", imagery: "none", cards: "sparing" },
};

/** Princípios visuais por websiteType (estratégia, não template). */
const TYPE_PROFILE: Record<string, {
  emphasis: EmphasisMode; density: DensityMode; cards: CardPolicy; imagery: ImageryPolicy;
  colorMode: ColorMode; radius: RadiusPolicy; accent: "rare" | "functional" | "expressive";
  measure: number; displayScale: number; rationale: string;
}> = {
  institutional: { emphasis: "typographic", density: "airy", cards: "sparing", imagery: "supporting", colorMode: "light", radius: "subtle", accent: "rare", measure: 68, displayScale: 1.0, rationale: "autoridade e clareza institucional" },
  corporate: { emphasis: "data", density: "balanced", cards: "structural", imagery: "supporting", colorMode: "light", radius: "subtle", accent: "functional", measure: 72, displayScale: 0.95, rationale: "escala, organização e credibilidade" },
  restaurant: { emphasis: "visual", density: "airy", cards: "avoid", imagery: "led", colorMode: "dark", radius: "none", accent: "expressive", measure: 60, displayScale: 1.2, rationale: "atmosfera e desejo sensorial" },
  portfolio: { emphasis: "visual", density: "airy", cards: "avoid", imagery: "led", colorMode: "light", radius: "none", accent: "rare", measure: 56, displayScale: 1.25, rationale: "o trabalho é o protagonista" },
  catalog: { emphasis: "product", density: "compact", cards: "structural", imagery: "led", colorMode: "light", radius: "subtle", accent: "functional", measure: 64, displayScale: 0.9, rationale: "varredura e comparação de itens" },
  ecommerce: { emphasis: "product", density: "compact", cards: "structural", imagery: "led", colorMode: "light", radius: "soft", accent: "expressive", measure: 62, displayScale: 0.9, rationale: "conversão por produto" },
  blog: { emphasis: "typographic", density: "airy", cards: "sparing", imagery: "supporting", colorMode: "light", radius: "none", accent: "rare", measure: 74, displayScale: 1.05, rationale: "leitura longa e ritmo editorial" },
  services: { emphasis: "typographic", density: "balanced", cards: "sparing", imagery: "supporting", colorMode: "light", radius: "subtle", accent: "functional", measure: 66, displayScale: 1.0, rationale: "explicação de serviço e confiança" },
  saas: { emphasis: "product", density: "balanced", cards: "sparing", imagery: "supporting", colorMode: "dark", radius: "soft", accent: "functional", measure: 64, displayScale: 1.1, rationale: "produto, clareza e prova técnica" },
  dashboard: { emphasis: "data", density: "compact", cards: "structural", imagery: "none", colorMode: "dark", radius: "soft", accent: "functional", measure: 60, displayScale: 0.75, rationale: "densidade informacional operacional" },
  landing: { emphasis: "typographic", density: "balanced", cards: "sparing", imagery: "supporting", colorMode: "dark", radius: "soft", accent: "expressive", measure: 60, displayScale: 1.15, rationale: "foco em uma única decisão" },
  custom: { emphasis: "typographic", density: "balanced", cards: "sparing", imagery: "supporting", colorMode: "contextual", radius: "subtle", accent: "functional", measure: 66, displayScale: 1.0, rationale: "direção neutra ajustada ao contexto" },
};

function detectStyles(prompt: string): { styles: string[]; prohibitions: string[] } {
  const t = deaccent(prompt);
  const styles: string[] = [];
  const prohibitions: string[] = [];
  for (const s of STYLE_TERMS) {
    for (const term of s.terms) {
      const idx = t.indexOf(term);
      if (idx === -1) continue;
      const before = t.slice(Math.max(0, idx - 40), idx);
      if (NEG.test(before)) continue;
      styles.push(s.key);
      break;
    }
  }
  for (const p of NEGATIVE_VISUALS) {
    for (const term of p.terms) {
      const idx = t.indexOf(term);
      if (idx === -1) continue;
      const before = t.slice(Math.max(0, idx - 40), idx);
      if (NEG.test(before)) { prohibitions.push(p.key); break; }
    }
  }
  return { styles: Array.from(new Set(styles)), prohibitions: Array.from(new Set(prohibitions)) };
}

function nicheKey(niche: string): string {
  const n = deaccent(niche);
  return Object.keys(NICHE_PROFILE).find((k) => n.includes(k)) || "";
}

function scaleFor(emphasis: EmphasisMode, density: DensityMode, displayScale: number, measure: number): TypeScale {
  const k = displayScale * (emphasis === "typographic" ? 1.06 : emphasis === "data" ? 0.86 : 1);
  const r = (v: number) => Math.round(v * k);
  return {
    display: r(72), h1: r(52), h2: r(36), h3: r(24),
    body: density === "compact" ? 15 : 17,
    label: 13,
    lineHeightTight: emphasis === "typographic" ? 1.08 : 1.12,
    lineHeightBody: density === "airy" ? 1.7 : 1.55,
    trackingDisplay: emphasis === "typographic" ? -0.02 : -0.01,
    measureCh: measure,
  };
}

function spacingFor(density: DensityMode, emphasis: EmphasisMode): SpacingScale {
  const base = 8;
  const steps = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160];
  const sectionY = density === "airy" ? 128 : density === "balanced" ? 96 : 64;
  return {
    base,
    steps,
    sectionY,
    blockGap: density === "airy" ? 48 : density === "balanced" ? 32 : 24,
    containerMax: emphasis === "data" ? 1440 : emphasis === "visual" ? 1360 : 1200,
    gutter: density === "compact" ? 16 : 24,
  };
}

export type DirectiveInput = {
  sourcePrompt?: string;
  styles?: string[];
  niche?: string;
  websiteType?: string;
  positioning?: string;
};

export function buildDesignDirective(input: DirectiveInput): DesignDirective {
  const wt = (input.websiteType || "custom").toLowerCase();
  const base = TYPE_PROFILE[wt] || TYPE_PROFILE.custom;
  const nk = nicheKey(input.niche || "");
  const np = (nk && NICHE_PROFILE[nk]) || {};
  const promptSignals = detectStyles([input.sourcePrompt || "", ...(input.styles || [])].join(" "));
  const user = new Set(promptSignals.styles);
  const rationale: string[] = [`websiteType=${wt}: ${base.rationale}`];
  if (nk) rationale.push(`niche=${nk}: perfil estético do setor aplicado sobre o tipo de site`);
  if (user.size) rationale.push(`user styles=${[...user].join(", ")}: prioridade máxima`);

  const field = <T,>(userVal: T | null, nicheVal: T | null | undefined, typeVal: T, label: string): DirectiveField<T> => {
    if (userVal != null) return { value: userVal, source: "user", reason: `instrução visual do usuário (${label})` };
    if (nicheVal != null) return { value: nicheVal, source: "niche", reason: `perfil do nicho ${nk} (${label})` };
    return { value: typeVal, source: "websiteType", reason: `princípio visual de ${wt} (${label})` };
  };

  const userColor: ColorMode | null = user.has("dark") ? "dark" : user.has("light") ? "light" : null;
  const userEmphasis: EmphasisMode | null = user.has("editorial") ? "typographic" : user.has("minimal") ? "typographic" : null;
  const userDensity: DensityMode | null = user.has("minimal") || user.has("luxury") ? "airy" : null;
  const userRadius: RadiusPolicy | null = promptSignals.prohibitions.includes("rounded")
    ? "none"
    : user.has("brutalist") ? "none" : user.has("playful") ? "pill" : null;
  const userCards: CardPolicy | null = promptSignals.prohibitions.includes("cards")
    ? "avoid" : user.has("editorial") || user.has("minimal") ? "sparing" : null;
  const userImagery: ImageryPolicy | null = promptSignals.prohibitions.includes("images") ? "none" : null;
  const userMotion: "still" | "subtle" | "expressive" | null = promptSignals.prohibitions.includes("animation")
    ? "still" : user.has("luxury") ? "subtle" : null;
  const userAccent: "rare" | "functional" | "expressive" | null = user.has("colorful")
    ? "expressive" : user.has("minimal") || user.has("luxury") ? "rare" : null;

  const density = field<DensityMode>(userDensity, np.density as DensityMode, base.density, "densidade");
  const emphasis = field<EmphasisMode>(userEmphasis, np.emphasis as EmphasisMode, base.emphasis, "ênfase");

  return {
    colorMode: field<ColorMode>(userColor, np.colorMode as ColorMode, base.colorMode, "modo de cor"),
    emphasis,
    density,
    radius: field<RadiusPolicy>(userRadius, np.radius as RadiusPolicy, base.radius, "raio"),
    cards: field<CardPolicy>(userCards, np.cards as CardPolicy, base.cards, "política de cards"),
    imagery: field<ImageryPolicy>(userImagery, np.imagery as ImageryPolicy, base.imagery, "imagem"),
    motion: userMotion
      ? { value: userMotion, source: "user", reason: "instrução de movimento do usuário" }
      : { value: base.emphasis === "data" ? "subtle" : "subtle", source: "websiteType", reason: "movimento discreto padrão" },
    accentUse: userAccent
      ? { value: userAccent, source: "user", reason: "instrução cromática do usuário" }
      : { value: base.accent, source: "websiteType", reason: `uso de acento típico de ${wt}` },
    typography: scaleFor(emphasis.value, density.value, base.displayScale * (user.has("luxury") ? 1.08 : 1), base.measure),
    spacing: spacingFor(density.value, emphasis.value),
    userStyleSignals: [...user],
    visualProhibitions: promptSignals.prohibitions,
    websiteType: wt,
    niche: nk,
    rationale,
  };
}

/** Tokens materializáveis (consumidos por renderer/quality gates). */
export function directiveTokens(d: DesignDirective) {
  const radiusPx = d.radius.value === "none" ? 0 : d.radius.value === "subtle" ? 4 : d.radius.value === "soft" ? 12 : 999;
  return {
    radius: { none: 0, sm: radiusPx ? Math.max(2, radiusPx / 2) : 0, md: radiusPx, lg: radiusPx ? radiusPx * 1.5 : 0 },
    typography: d.typography,
    spacing: d.spacing,
    shadow: d.visualProhibitions.includes("shadow")
      ? { sm: "none", md: "none" }
      : { sm: "0 1px 2px rgb(0 0 0 / 0.06)", md: "0 12px 32px -12px rgb(0 0 0 / 0.28)" },
    gradientAllowed: !d.visualProhibitions.includes("gradient"),
    glassAllowed: !d.visualProhibitions.includes("glass"),
    imageryPolicy: d.imagery.value,
    cardPolicy: d.cards.value,
  };
}
