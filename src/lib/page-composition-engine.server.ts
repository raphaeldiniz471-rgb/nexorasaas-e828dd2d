/**
 * NEXORA V30 — PAGE COMPOSITION ENGINE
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

export type CompositionMode = 
  | "LANDING_CONVERSION"
  | "WEBSITE_EXPLORATION"
  | "SAAS_PRODUCT"
  | "ECOMMERCE_COMMERCE"
  | "DASHBOARD_PRODUCT";

export type PageComposition = {
  sections: Record<string, SectionComposition>;
  global: {
    grid: "12-column" | "8-column" | "editorial" | "asymmetric";
    rhythm: "narrative" | "staccato" | "fluid";
    whitespace: number;
    mode: CompositionMode;
  };
};

export function composePageStructure(
  intent: ProjectIntent,
  direction: CreativeDirectionDocument,
  arch: Architecture,
  blocks: UiBlock[]
): PageComposition {
  const soph = intent.sophistication === "high" || direction.brand_identity.sophistication_level === "high" ? 1.2 : 1;
  const isEditorial = direction.brand_identity.design_style === "editorial" || arch.designLanguage === "editorial";
  
  // NEXORA V37 — Composition Mode Decision
  let mode: CompositionMode = "LANDING_CONVERSION";
  if (intent.projectType === "website" && intent.siteArchitecture === "multi_page") {
    mode = "WEBSITE_EXPLORATION";
  } else if (intent.projectType === "saas") {
    mode = "SAAS_PRODUCT";
  }

  const composition: PageComposition = {
    sections: {},
    global: {
      grid: isEditorial ? "editorial" : (soph > 1 ? "asymmetric" : "12-column"),
      rhythm: mode === "WEBSITE_EXPLORATION" ? "fluid" : "narrative",
      whitespace: mode === "WEBSITE_EXPLORATION" ? 1.4 : (soph > 1 ? 1.2 : 1.0),
      mode
    }
  };

  blocks.forEach((block, idx) => {
    composition.sections[block.kind + idx] = decideSectionComposition(block, intent, direction, arch, idx, blocks.length, mode);
  });

  return composition;
}

function decideSectionComposition(
  block: UiBlock,
  intent: ProjectIntent,
  direction: CreativeDirectionDocument,
  arch: Architecture,
  index: number,
  total: number,
  mode: CompositionMode
): SectionComposition {
  const isFirst = index === 0;
  const isDense = mode === "LANDING_CONVERSION" ? index % 2 === 0 : false;
  
  let pattern: CompositionPattern = "minimal";
  let width: SectionComposition["width"] = mode === "WEBSITE_EXPLORATION" ? "wide" : "contained";
  
  if (block.kind === "hero") {
    pattern = mode === "WEBSITE_EXPLORATION" ? "split" : "immersive";
  } else if (block.kind === "features") {
    pattern = mode === "WEBSITE_EXPLORATION" ? "grid" as any : "alternating";
  }

  return {
    pattern,
    width,
    alignment: isFirst ? "center" : "left",
    density: mode === "WEBSITE_EXPLORATION" ? "airy" : (isDense ? "dense" : "balanced"),
    hierarchy: isFirst ? "primary" : "secondary",
    spacing: {
      paddingY: mode === "WEBSITE_EXPLORATION" ? "10rem" : "6rem",
      gap: "4rem",
    }
  };
}
