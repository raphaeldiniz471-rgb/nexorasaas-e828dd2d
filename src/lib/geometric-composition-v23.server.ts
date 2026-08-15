import { ExperienceArchitecture } from "./experience-architecture-v23.server";

export interface GeometricCompositionPlan {
  containerStrategy: "contained" | "full-width" | "asymmetric" | "fluid";
  gridStrategy: "standard-12" | "bento" | "editorial" | "asymmetric-split" | "masonry";
  columnStrategy: "fixed" | "dynamic" | "layered";
  sectionRhythm: "even" | "progressive" | "dramatic";
  whitespaceDensity: "minimal" | "comfortable" | "expansive";
  contentDensity: "text-heavy" | "visual-heavy" | "balanced";
  alignmentStrategy: "left" | "center" | "asymmetric";
  imageProportion: number; // 0 to 1
  textProportion: number; // 0 to 1
  visualHierarchy: "top-down" | "z-pattern" | "f-pattern" | "chaotic-curated";
  sectionTransitions: "clean" | "overlapping" | "soft" | "bold";
  foldComposition: string;
}

export function deriveGeometry(exp: ExperienceArchitecture): GeometricCompositionPlan {
  const isSpacious = exp.density === "spacious";
  
  return {
    containerStrategy: exp.firstFoldBehavior === "immersive" ? "full-width" : "contained",
    gridStrategy: exp.firstFoldBehavior === "asymmetric" ? "asymmetric-split" : "editorial",
    columnStrategy: "dynamic",
    sectionRhythm: exp.rhythm === "slow" ? "dramatic" : "progressive",
    whitespaceDensity: isSpacious ? "expansive" : "comfortable",
    contentDensity: exp.informationPerViewport === "high" ? "text-heavy" : "visual-heavy",
    alignmentStrategy: exp.firstFoldBehavior === "statement-first" ? "center" : "left",
    imageProportion: 0.6,
    textProportion: 0.4,
    visualHierarchy: "top-down",
    sectionTransitions: "clean",
    foldComposition: exp.firstFoldBehavior
  };
}
