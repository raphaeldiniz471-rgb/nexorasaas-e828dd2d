export type CreativeConstraints = {
  prohibitedComponents?: string[];
  preferredComponents?: string[];
  prohibitedLayouts?: string[];
  preferredLayouts?: string[];
  prohibitedPatterns?: string[];
  preferredPatterns?: string[];
  density?: "low" | "medium" | "high";
  structuralFreedom?: "low" | "medium" | "high" | "experimental";
  hardConstraints?: string[];
  softConstraints?: string[];
  forbiddenPatterns?: string[];
};

export interface CreativeConstraintRegistryV23 extends CreativeConstraints {
  version: "V23";
  deviationLock: boolean;
}

export const CARD_FAMILY = [
  "card",
  "feature-card",
  "benefit-card",
  "service-card",
  "testimonial-card",
  "pricing-card",
  "info-card",
  "content-card",
];

export const GRID_CARD_FAMILY = [
  "card-grid",
  "feature-grid",
  "benefit-grid",
];

export const HERO_FAMILY = ["hero", "hero-section", "main-hero"];

export function extractConstraints(prompt: string): CreativeConstraintRegistryV23 {
  const p = prompt.toLowerCase();
  const constraints: CreativeConstraintRegistryV23 = {
    version: "V23",
    deviationLock: true,
    hardConstraints: [],
    forbiddenPatterns: []
  };

  if (p.includes("não use cards") || p.includes("sem cards") || p.includes("não quero cards")) {
    constraints.prohibitedComponents = CARD_FAMILY;
    constraints.prohibitedLayouts = GRID_CARD_FAMILY;
    constraints.hardConstraints?.push("NO_CARDS");
  }
  
  if (p.includes("não quero uma landing tradicional") || p.includes("evite landing tradicional")) {
    constraints.forbiddenPatterns?.push("traditional_landing");
  }

  if (p.includes("não use hero convencional") || p.includes("sem hero padrão")) {
    constraints.prohibitedComponents = [...(constraints.prohibitedComponents || []), ...HERO_FAMILY];
    constraints.hardConstraints?.push("NO_CONVENTIONAL_HERO");
  }
  
  if (p.includes("minimalista")) {
    constraints.density = "low";
  }

  if (p.includes("editorial")) {
    constraints.preferredPatterns = ["editorial"];
  }

  return constraints;
}

export function validateBlueprint(blueprint: any, constraints: CreativeConstraintRegistryV23): boolean {
  if (constraints.prohibitedComponents) {
    const blocks = blueprint.blocks || blueprint.pages?.flatMap((p: any) => p.sections) || [];
    for (const kind of blocks.map((b: any) => b.kind)) {
      if (constraints.prohibitedComponents.includes(kind)) return false;
    }
  }
  return true;
}
