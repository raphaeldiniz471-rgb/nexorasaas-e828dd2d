/**
 * NEXORA — BIBLIOTECA DE VARIAÇÕES (não é template).
 *
 * Cada família de componente tem múltiplas variações. A escolha é feita pela
 * INTENÇÃO interpretada; RNG determinístico só entra quando a intenção não
 * determina o valor (prompt genérico) — e nunca para conteúdo.
 */
import type { CreativeDirection, PromptInterpretation } from "./types";

export const VARIANTS = {
  opening: ["image", "statement", "manifesto", "product", "demo", "gallery", "editorial", "interface", "commercial", "immersive", "navigation", "hero"],
  nav: ["hidden", "minimal", "centered", "split", "sidebar", "floating-pill", "sectioned"],
  features: ["grid-3", "grid-2", "list-editorial", "alternating", "numbered-steps", "bento", "table", "timeline"],
  gallery: ["mosaic", "masonry", "carousel", "full-bleed-strip", "grid-4", "editorial-pairs"],
  testimonials: ["single-quote", "grid", "wall", "carousel", "editorial-inline", "logos+quote"],
  pricing: ["cards", "table", "single-offer", "toggle", "inline-list"],
  faq: ["accordion", "two-col", "list", "inline-editorial"],
  cta: ["banner", "split", "full-bleed", "inline-form", "sticky-bar", "quiet-link"],
  footer: ["minimal", "columns", "bold", "split"],
  content: ["prose", "split-media", "quote-block", "stat-row", "steps", "story"],
} as const;

export type VariantFamily = keyof typeof VARIANTS;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Escolha determinística por seed (só para o que a intenção não determina). */
export function pickBySeed<T>(items: readonly T[], seed: string, salt: string): T {
  if (!items.length) throw new Error("pickBySeed: vazio");
  return items[hash(`${seed}::${salt}`) % items.length];
}

/**
 * Escolha dirigida por intenção: a lista candidata já é filtrada pela intenção,
 * e o desempate usa seed (garante diversidade entre projetos parecidos).
 */
export function chooseVariant(
  family: VariantFamily,
  candidates: readonly string[],
  seed: string,
): string {
  const pool = candidates.length ? candidates : VARIANTS[family];
  return pickBySeed(pool, seed, family);
}

/** Candidatos de variação por intenção — o nicho não participa da decisão. */
export function candidatesFor(
  family: VariantFamily,
  intent: PromptInterpretation,
  direction: CreativeDirection,
): string[] {
  const s = intent.styles;
  const editorial = s.includes("editorial") || direction.hierarchy === "type-dominant";
  const minimal = s.includes("minimalista") || direction.density === "ultra-low" || direction.density === "low";
  const bold = s.includes("brutalista") || s.includes("futurista") || direction.rhythm === "staccato";
  const cine = s.includes("cinematografico") || s.includes("imersivo") || direction.motion === "cinematic";
  const noCards = !direction.componentStyle.cards;

  switch (family) {
    case "nav":
      return intent.navigation === "none"
        ? ["hidden"]
        : intent.navigation === "minimal"
          ? ["minimal", "floating-pill", "centered"]
          : intent.navigation === "sectioned"
            ? ["sectioned", "split", "sidebar"]
            : editorial
              ? ["centered", "split"]
              : ["minimal", "split", "centered", "floating-pill"];
    case "features":
      if (noCards) return editorial ? ["list-editorial", "alternating", "numbered-steps"] : ["alternating", "list-editorial", "table", "timeline"];
      if (bold) return ["bento", "grid-2", "numbered-steps"];
      if (minimal) return ["grid-3", "list-editorial", "alternating"];
      return ["grid-3", "grid-2", "bento", "alternating", "numbered-steps"];
    case "gallery":
      return cine ? ["full-bleed-strip", "mosaic", "editorial-pairs"] : editorial ? ["editorial-pairs", "masonry"] : ["mosaic", "grid-4", "masonry", "carousel"];
    case "testimonials":
      if (noCards) return ["single-quote", "editorial-inline", "logos+quote"];
      return minimal ? ["single-quote", "grid"] : ["grid", "wall", "carousel", "logos+quote"];
    case "pricing":
      return noCards ? ["table", "single-offer", "inline-list"] : minimal ? ["single-offer", "cards"] : ["cards", "table", "toggle"];
    case "faq":
      return editorial ? ["inline-editorial", "two-col"] : ["accordion", "list", "two-col"];
    case "cta":
      return direction.ctaStrategy.intensity === "aggressive"
        ? ["full-bleed", "sticky-bar", "banner"]
        : direction.ctaStrategy.intensity === "soft"
          ? ["quiet-link", "inline-form", "split"]
          : ["banner", "split", "inline-form"];
    case "footer":
      return minimal ? ["minimal", "split"] : intent.navigation === "sectioned" ? ["columns", "split"] : ["minimal", "columns", "bold", "split"];
    case "content":
      return editorial ? ["prose", "quote-block", "story"] : ["split-media", "steps", "stat-row", "prose"];
    case "opening":
      return [...VARIANTS.opening];
    default:
      return [...VARIANTS[family]];
  }
}
