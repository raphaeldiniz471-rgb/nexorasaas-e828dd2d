/**
 * Nexora Premium Design Engine V2.
 * Deterministicamente escolhe variantes de layout, paleta e tipografia por nicho
 * para que sites consecutivos não pareçam o mesmo template.
 */
import type { NicheKey } from "./site-brain.server";

export type HeroVariant = "center" | "split" | "bento";
export type FeaturesVariant = "grid" | "bento" | "timeline";
export type TestimonialsVariant = "grid" | "masonry" | "wall";
export type FaqVariant = "accordion" | "two-col";
export type NavVariant = "minimal" | "centered" | "split" | "pill";
export type FooterVariant = "minimal" | "columns" | "bold" | "split";
export type CtaVariant = "card" | "banner" | "split";
export type CardRadius = "sm" | "md" | "lg" | "xl";
export type ButtonShape = "pill" | "rounded" | "square";
export type AccentStyle = "gradient" | "solid" | "outline";

export interface DesignPlan {
  hero: HeroVariant;
  features: FeaturesVariant;
  testimonials: TestimonialsVariant;
  faq: FaqVariant;
  nav: NavVariant;
  footer: FooterVariant;
  cta: CtaVariant;
  cardRadius: CardRadius;
  buttonShape: ButtonShape;
  accentStyle: AccentStyle;
  sectionOrder: string[];
  density: "compact" | "spacious";
  layout: "minimal" | "bold" | "classic";
  font: string;
  palette: {
    bg: string; surface: string; text: string; muted: string; accent: string; accent2: string;
  };
}

const PALETTES: Record<NicheKey, DesignPlan["palette"][]> = {
  barbearia: [
    { bg: "#0a0a0a", surface: "#141414", text: "#f4ede0", muted: "#8a8275", accent: "#c9a44a", accent2: "#e0c068" },
    { bg: "#0b0b0d", surface: "#16161a", text: "#ece6d8", muted: "#7d7668", accent: "#b87333", accent2: "#d49a5b" },
  ],
  salao: [
    { bg: "#0f0a0d", surface: "#1b1318", text: "#fbeef1", muted: "#a08b94", accent: "#e6a4b4", accent2: "#d4af7a" },
    { bg: "#fff8f5", surface: "#fdeee5", text: "#2a1820", muted: "#7a6068", accent: "#c97a8f", accent2: "#d4a574" },
  ],
  restaurante: [
    { bg: "#0c0806", surface: "#1a120c", text: "#f5e9d6", muted: "#a08a72", accent: "#d4842a", accent2: "#9b3a1e" },
    { bg: "#fdf8f0", surface: "#f5ead6", text: "#2a1a0e", muted: "#7a5a3e", accent: "#a83a1e", accent2: "#d4842a" },
  ],
  pet: [
    { bg: "#0b1218", surface: "#15202a", text: "#eaf3fb", muted: "#7e95a8", accent: "#5cbdb9", accent2: "#f7c873" },
    { bg: "#fef8f3", surface: "#fbeadb", text: "#1f1a17", muted: "#7a6a5e", accent: "#ff8a5b", accent2: "#3aa8a4" },
  ],
  advogado: [
    { bg: "#0a0f1c", surface: "#121a2d", text: "#e8edf3", muted: "#7a8aa3", accent: "#c9a84c", accent2: "#3b6fa0" },
  ],
  academia: [
    { bg: "#08090a", surface: "#121316", text: "#f0f2f4", muted: "#7c8088", accent: "#c6ff3a", accent2: "#ff5722" },
    { bg: "#0a0a0a", surface: "#141414", text: "#f5f5f5", muted: "#808080", accent: "#ff6b00", accent2: "#ffdd00" },
  ],
  clinica: [
    { bg: "#f7fafd", surface: "#ffffff", text: "#0c2340", muted: "#5e6c80", accent: "#2d8a9e", accent2: "#5cbdb9" },
    { bg: "#0c1620", surface: "#152234", text: "#e8f1f8", muted: "#7a90a8", accent: "#5cbdb9", accent2: "#a8e0db" },
  ],
  ecommerce: [
    { bg: "#fafafa", surface: "#ffffff", text: "#0a0a0a", muted: "#737373", accent: "#0a0a0a", accent2: "#ff5722" },
    { bg: "#0a0a0a", surface: "#161616", text: "#fafafa", muted: "#888", accent: "#ff5722", accent2: "#ffeb3b" },
  ],
  mercado: [
    { bg: "#ffffff", surface: "#f5f7f4", text: "#142214", muted: "#5a6a5a", accent: "#2e7d32", accent2: "#f57c00" },
  ],
  app: [
    { bg: "#08081a", surface: "#121232", text: "#eaeaff", muted: "#8a8ab0", accent: "#7c6cff", accent2: "#22d3ee" },
  ],
  saas: [
    { bg: "#0a0a14", surface: "#13131f", text: "#eef0f5", muted: "#7e8294", accent: "#7c6cff", accent2: "#22d3ee" },
    { bg: "#08090d", surface: "#11131a", text: "#f2f3f7", muted: "#7a8094", accent: "#3b82f6", accent2: "#a78bfa" },
  ],
  agencia: [
    { bg: "#0a0a0a", surface: "#141414", text: "#f5f5f5", muted: "#808080", accent: "#ff5722", accent2: "#c6ff3a" },
    { bg: "#0d0a14", surface: "#181225", text: "#f0eaff", muted: "#8a829a", accent: "#a855f7", accent2: "#f43f5e" },
  ],
  curso: [
    { bg: "#0a0a14", surface: "#141425", text: "#eef0f5", muted: "#828aa0", accent: "#f59e0b", accent2: "#7c6cff" },
  ],
  imobiliaria: [
    { bg: "#faf8f3", surface: "#ffffff", text: "#1a1f1a", muted: "#6a6e6a", accent: "#4a6741", accent2: "#c9a84c" },
    { bg: "#0c1410", surface: "#16201a", text: "#eef2ec", muted: "#869488", accent: "#a8c49d", accent2: "#c9a84c" },
  ],
  influencer: [
    { bg: "#0a0a0a", surface: "#161616", text: "#fafafa", muted: "#888", accent: "#ec4899", accent2: "#f59e0b" },
  ],
  landing: [
    { bg: "#0a0a14", surface: "#13131f", text: "#eef0f5", muted: "#7e8294", accent: "#7c6cff", accent2: "#22d3ee" },
  ],
};

const FONTS: Record<NicheKey, string[]> = {
  barbearia:   ["Bricolage Grotesque", "Space Grotesk"],
  salao:       ["Outfit", "Plus Jakarta Sans"],
  restaurante: ["Bricolage Grotesque", "Sora"],
  pet:         ["Plus Jakarta Sans", "Outfit"],
  advogado:    ["Sora", "Manrope"],
  academia:    ["Space Grotesk", "Bricolage Grotesque"],
  clinica:     ["Manrope", "Plus Jakarta Sans"],
  ecommerce:   ["Inter", "Manrope"],
  mercado:     ["Plus Jakarta Sans", "Inter"],
  app:         ["Space Grotesk", "Sora"],
  saas:        ["Inter", "Space Grotesk"],
  agencia:     ["Bricolage Grotesque", "Space Grotesk"],
  curso:       ["Sora", "Plus Jakarta Sans"],
  imobiliaria: ["Sora", "Outfit"],
  influencer:  ["Bricolage Grotesque", "Outfit"],
  landing:     ["Inter", "Space Grotesk"],
};

// Preferências de variantes por nicho — listadas em ordem, hash escolhe.
const HERO_BY_NICHE: Record<NicheKey, HeroVariant[]> = {
  barbearia: ["split", "center"],
  salao: ["split", "center"],
  restaurante: ["split", "bento"],
  pet: ["center", "split"],
  advogado: ["split", "center"],
  academia: ["bento", "split"],
  clinica: ["split", "center"],
  ecommerce: ["bento", "split"],
  mercado: ["split", "center"],
  app: ["bento", "split"],
  saas: ["bento", "split", "center"],
  agencia: ["bento", "split"],
  curso: ["center", "split"],
  imobiliaria: ["split", "bento"],
  influencer: ["split", "center"],
  landing: ["center", "split", "bento"],
};

const FEATURES_BY_NICHE: Record<NicheKey, FeaturesVariant[]> = {
  barbearia: ["grid", "timeline"],
  salao: ["grid", "bento"],
  restaurante: ["bento", "grid"],
  pet: ["grid", "bento"],
  advogado: ["timeline", "grid"],
  academia: ["bento", "grid"],
  clinica: ["grid", "timeline"],
  ecommerce: ["bento", "grid"],
  mercado: ["grid"],
  app: ["bento", "grid"],
  saas: ["bento", "grid"],
  agencia: ["bento", "grid"],
  curso: ["timeline", "grid"],
  imobiliaria: ["bento", "grid"],
  influencer: ["bento", "grid"],
  landing: ["bento", "grid", "timeline"],
};

function fnv1a(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}
function pick<T>(arr: T[], seed: string, salt: string): T {
  return arr[fnv1a(seed + ":" + salt) % arr.length];
}

export function buildDesignPlan(niche: NicheKey, seed: string): DesignPlan {
  const palettes = PALETTES[niche] ?? PALETTES.landing;
  const fonts = Array.from(new Set(Object.values(FONTS).flat()));

  const allSections = ["gallery", "stats", "features", "testimonials", "pricing", "faq"];
  // Embaralha (Fisher-Yates determinístico). Mantém hero/cta/footer fixos nas pontas.
  const shuffled = [...allSections];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = fnv1a(seed + ":order:" + i) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  // Features sempre nos 3 primeiros para manter força comercial.
  const featIdx = shuffled.indexOf("features");
  if (featIdx > 2) {
    shuffled.splice(featIdx, 1);
    shuffled.splice(fnv1a(seed + ":fpos") % 3, 0, "features");
  }
  const sectionOrder = ["hero", ...shuffled, "cta", "footer"];

  return {
    hero: pick<HeroVariant>(["center", "split", "bento"], seed, "hero"),
    features: pick<FeaturesVariant>(["grid", "bento", "timeline"], seed, "feat"),
    testimonials: pick<TestimonialsVariant>(["grid", "masonry", "wall"], seed, "test"),
    faq: pick<FaqVariant>(["accordion", "two-col"], seed, "faq"),
    nav: pick<NavVariant>(["minimal", "centered", "split", "pill"], seed, "nav"),
    footer: pick<FooterVariant>(["minimal", "columns", "bold", "split"], seed, "foot"),
    cta: pick<CtaVariant>(["card", "banner", "split"], seed, "ctav"),
    cardRadius: pick<CardRadius>(["sm", "md", "lg", "xl"], seed, "rad"),
    buttonShape: pick<ButtonShape>(["pill", "rounded", "square"], seed, "btn"),
    accentStyle: pick<AccentStyle>(["gradient", "solid", "outline"], seed, "acc"),
    sectionOrder,
    density: pick<"compact" | "spacious">(["spacious", "spacious", "compact"], seed, "den"),
    layout: pick<"minimal" | "bold" | "classic">(["bold", "minimal", "classic"], seed, "lay"),
    font: pick(fonts, seed, "font"),
    palette: pick(palettes, seed, "pal"),
  };
}
