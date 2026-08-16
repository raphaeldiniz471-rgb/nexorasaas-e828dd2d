/**
 * NEXORA V2.2 — HOME COMPOSITION STRATEGY
 *
 * Guia arquitetural (não template rígido) para a Home de cada websiteType.
 * O tipo de site define a estratégia; o propósito da página define a composição;
 * os requisitos do usuário definem as restrições.
 */
export type OpeningKind =
  | "hero"
  | "editorial-intro"
  | "split-intro"
  | "product-showcase"
  | "visual-statement"
  | "navigation-led"
  | "immersive-opening"
  | "content-first"
  | "contextual-intro";

export type HomeStrategy = {
  opening: OpeningKind;
  /** Aberturas alternativas quando o hero tradicional é proibido. */
  alternativeOpenings: OpeningKind[];
  /** Sequência arquitetural sugerida (ordem = narrativa, não template). */
  flow: string[];
  /** Blocos que só entram se houver conteúdo/requisito que os justifique. */
  optional: string[];
  rationale: string;
};

const STRATEGIES: Record<string, HomeStrategy> = {
  landing: {
    opening: "hero",
    alternativeOpenings: ["visual-statement", "split-intro"],
    flow: ["hero", "benefits", "proof", "offer", "cta"],
    optional: ["faq", "testimonials"],
    rationale: "conversão concentrada — comportamento esperado de landing page",
  },
  institutional: {
    opening: "editorial-intro",
    alternativeOpenings: ["contextual-intro", "split-intro", "content-first"],
    flow: ["identity", "company-context", "capabilities", "proof", "services", "institutional-content", "contact"],
    optional: ["team", "gallery", "certifications"],
    rationale: "identidade e posicionamento antes de oferta",
  },
  corporate: {
    opening: "split-intro",
    alternativeOpenings: ["editorial-intro", "contextual-intro"],
    flow: ["brand-positioning", "business-areas", "scale", "proof", "leadership", "institutional-info", "contact"],
    optional: ["investors", "press", "careers"],
    rationale: "escala, governança e credibilidade institucional",
  },
  restaurant: {
    opening: "immersive-opening",
    alternativeOpenings: ["visual-statement", "editorial-intro"],
    flow: ["visual-identity", "signature-offerings", "menu-highlights", "atmosphere", "experience", "location-reservation"],
    optional: ["chef", "events", "gallery"],
    rationale: "experiência sensorial antes de informação",
  },
  portfolio: {
    opening: "visual-statement",
    alternativeOpenings: ["content-first", "editorial-intro"],
    flow: ["creative-identity", "selected-work", "project-exploration", "capabilities", "process", "about", "contact"],
    optional: ["awards", "clients"],
    rationale: "o trabalho é o argumento principal",
  },
  saas: {
    opening: "product-showcase",
    alternativeOpenings: ["split-intro", "visual-statement"],
    flow: ["product-value", "product-experience", "capabilities", "workflow", "integrations", "pricing", "trust"],
    optional: ["docs", "security", "testimonials"],
    rationale: "valor do produto demonstrado, não prometido",
  },
  dashboard: {
    opening: "navigation-led",
    alternativeOpenings: ["content-first"],
    flow: ["navigation", "overview", "data", "actions", "status", "contextual-modules"],
    optional: ["alerts", "shortcuts"],
    rationale: "produto operacional — sem home de marketing",
  },
  catalog: {
    opening: "contextual-intro",
    alternativeOpenings: ["navigation-led", "visual-statement"],
    flow: ["brand-context", "categories", "featured-products", "product-discovery", "filters-search"],
    optional: ["promotions", "brands"],
    rationale: "descoberta de produto acima de discurso",
  },
  ecommerce: {
    opening: "product-showcase",
    alternativeOpenings: ["navigation-led", "visual-statement"],
    flow: ["shopping-intent", "product-discovery", "categories", "products", "offers", "trust", "purchase-path"],
    optional: ["reviews", "shipping"],
    rationale: "caminho de compra é a narrativa",
  },
  blog: {
    opening: "editorial-intro",
    alternativeOpenings: ["content-first", "visual-statement"],
    flow: ["editorial-identity", "featured-content", "categories", "latest-content", "authors-topics"],
    optional: ["newsletter", "archive"],
    rationale: "conteúdo é o produto",
  },
  services: {
    opening: "contextual-intro",
    alternativeOpenings: ["split-intro", "editorial-intro"],
    flow: ["service-positioning", "service-categories", "expertise", "process", "proof", "contact"],
    optional: ["pricing", "faq"],
    rationale: "competência e processo antes de conversão",
  },
  custom: {
    opening: "contextual-intro",
    alternativeOpenings: ["editorial-intro", "split-intro", "content-first"],
    flow: ["identity", "context", "capabilities", "proof", "contact"],
    optional: ["gallery"],
    rationale: "composição neutra derivada do contexto do negócio",
  },
};

export function homeStrategyFor(websiteType?: string): HomeStrategy {
  return STRATEGIES[String(websiteType || "custom")] ?? STRATEGIES.custom;
}

/** Escolhe a abertura respeitando restrições do usuário e o contexto do negócio. */
export function chooseOpening(
  websiteType: string | undefined,
  opts: { heroProhibited?: boolean; traditionalHeroProhibited?: boolean; businessSignal?: string } = {},
): { kind: OpeningKind; reason: string } {
  const s = homeStrategyFor(websiteType);
  if (opts.heroProhibited || (opts.traditionalHeroProhibited && s.opening === "hero")) {
    const alt = s.alternativeOpenings[0] ?? "editorial-intro";
    return { kind: alt, reason: "hero tradicional proibido pelo usuário — abertura alternativa" };
  }
  if (opts.traditionalHeroProhibited) {
    return { kind: s.opening, reason: `${s.rationale} (abertura não-tradicional)` };
  }
  return { kind: s.opening, reason: s.rationale };
}

/** Detector de viés: hero → features → cta repetido artificialmente. */
export function detectGenericHomePattern(kinds: string[], websiteType?: string): boolean {
  if (websiteType === "landing") return false;
  const core = kinds.filter((k) => k !== "footer" && k !== "nav").slice(0, 3).join(">");
  return core === "hero>features>cta";
}

export const HomeCompositionStrategy = { homeStrategyFor, chooseOpening, detectGenericHomePattern };
