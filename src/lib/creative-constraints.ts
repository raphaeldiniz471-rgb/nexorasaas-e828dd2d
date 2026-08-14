export type CreativeConstraints = {
  prohibitedComponents?: string[];
  preferredComponents?: string[];
  prohibitedLayouts?: string[];
  preferredLayouts?: string[];
  prohibitedPatterns?: string[];
  preferredPatterns?: string[];
  density?: "low" | "medium" | "high";
  structuralFreedom?: "low" | "medium" | "high" | "experimental";
};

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

export function extractConstraints(prompt: string): CreativeConstraints {
  const p = prompt.toLowerCase();
  const constraints: CreativeConstraints = {};

  if (p.includes("não use cards") || p.includes("sem cards") || p.includes("não quero cards")) {
    constraints.prohibitedComponents = CARD_FAMILY;
    constraints.prohibitedLayouts = GRID_CARD_FAMILY;
  }
  
  if (p.includes("não quero uma landing tradicional") || p.includes("evite landing tradicional")) {
    constraints.prohibitedPatterns = ["traditional_landing"];
  }
  
  if (p.includes("minimalista")) {
    constraints.density = "low";
  }

  if (p.includes("editorial")) {
    constraints.preferredPatterns = ["editorial"];
  }

  return constraints;
}

export function validateBlueprint(blueprint: any, constraints: CreativeConstraints): boolean {
  if (constraints.prohibitedComponents) {
    for (const kind of blueprint.blocks.map((b: any) => b.kind)) {
      if (constraints.prohibitedComponents.includes(kind)) return false;
    }
  }
  return true;
}
