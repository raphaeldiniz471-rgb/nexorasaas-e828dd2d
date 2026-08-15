/**
 * NEXORA V30 — PAGE COMPOSITION ENGINE
 * 
 * Camada de inteligência responsável por decidir a composição visual, hierarquia
 * e ritmo das páginas a partir do Business Design DNA.
 */
import { Architecture } from "./design-architecture-engine";
import { ProjectIntent, UiBlock } from "./ui-intent-composer.server";
import { CreativeDirectionDocument } from "./creative-director.server";

export type CompositionPattern = 
  | "centered" | "editorial" | "split" | "asymmetric" | "product-focused" 
  | "image-led" | "cinematic" | "minimal" | "commercial" | "immersive"
  | "bento" | "masonry" | "feature-spotlight" | "alternating" | "full-width";

export type SectionComposition = {
  pattern: CompositionPattern;
  width: "full" | "contained" | "narrow" | "wide";
  alignment: "left" | "center" | "right" | "justify";
  density: "airy" | "balanced" | "dense";
  hierarchy: "primary" | "secondary" | "supporting";
  spacing: {
    paddingY: string;
    gap: string;
  };
};

export type SiteCompositionContext = {
  projectType: string;
  siteArchitecture: string;
  siteMap: any;
  currentPage: string;
  pagePurpose: string;
  globalNavigation: boolean;
  globalFooter: boolean;
  businessDNA: any;
  creativeBrief: any;
};

export type PageComposition = {
  sections: Record<string, SectionComposition>;
  global: {
    grid: "12-column" | "8-column" | "editorial" | "asymmetric";
    rhythm: "narrative" | "staccato" | "fluid";
    whitespace: number; // 0-1 multiplier
  };
  siteContext?: SiteCompositionContext;
};

/**
 * Decide a composição de uma página baseada no DNA do negócio e na direção criativa.
 */
export function composePageStructure(
  intent: ProjectIntent,
  direction: CreativeDirectionDocument,
  arch: Architecture,
  blocks: UiBlock[]
): PageComposition {
  const soph = intent.sophistication === "high" || direction.brand_identity.sophistication_level === "high" ? 1.2 : 1;
  const isEditorial = direction.brand_identity.design_style === "editorial" || arch.designLanguage === "editorial";
  
  const composition: PageComposition = {
    sections: {},
    global: {
      grid: isEditorial ? "editorial" : (soph > 1 ? "asymmetric" : "12-column"),
      rhythm: "narrative",
      whitespace: soph > 1 ? 1.2 : 1.0,
    }
  };

  blocks.forEach((block, idx) => {
    composition.sections[block.kind + idx] = decideSectionComposition(block, intent, direction, arch, idx, blocks.length);
  });

  return composition;
}

function decideSectionComposition(
  block: UiBlock,
  intent: ProjectIntent,
  direction: CreativeDirectionDocument,
  arch: Architecture,
  index: number,
  total: number
): SectionComposition {
  const isFirst = index === 0;
  const isLast = index === total - 1;
  const soph = intent.sophistication === "high" ? 1.2 : 1;
  
  // RITMO VISUAL: Alternar densidade baseada no índice (par/ímpar)
  const isDense = index % 2 === 0;
  
  let pattern: CompositionPattern = "minimal";
  let width: SectionComposition["width"] = "contained";
  
  if (block.kind === "hero") {
    pattern = arch.hero === "immersive" ? "immersive" : (arch.hero === "editorial" ? "editorial" : "split");
    width = pattern === "immersive" ? "full" : "contained";
  } else if (block.kind === "features" || block.kind === "benefits") {
    pattern = arch.grid === "bento" ? "bento" : (isDense ? "alternating" : "feature-spotlight");
    width = arch.grid === "asymmetric" ? "wide" : "contained";
  } else if (block.kind === "cta") {
    pattern = soph > 1.1 ? "cinematic" : "centered";
    width = pattern === "cinematic" ? "full" : "contained";
  }

  return {
    pattern,
    width,
    alignment: isFirst ? "center" : (index % 3 === 0 ? "left" : "center"),
    density: isDense ? "dense" : "airy",
    hierarchy: isFirst ? "primary" : (isLast ? "primary" : "secondary"),
    spacing: {
      paddingY: isFirst ? "0" : (arch.rhythm === "airy" ? "12rem" : "6rem"),
      gap: arch.rhythm === "compact" ? "2rem" : "4rem",
    }
  };
}
