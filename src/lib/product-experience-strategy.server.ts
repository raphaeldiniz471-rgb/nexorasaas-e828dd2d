import { ProductType } from "./product-type-detector.server";
import { MasterDocument } from "./master-document.server";

export interface ProductExperienceStrategy {
  type: ProductType;
  objective: string;
  primaryActions: string[];
  secondaryActions: string[];
  mainEntities: string[];
  navigationStructure: "SIDEBAR" | "TOPBAR" | "BOTTOMBAR" | "HYBRID";
  informationArchitecture: {
    hierarchy: string[];
    criticalFlows: string[];
  };
  stateRequirements: string[];
  onboardingRequired: boolean;
}

/**
 * NEXORA V36 — PRODUCT EXPERIENCE STRATEGY.
 * Define a estratégia de UX baseada na classificação do produto.
 */
export function deriveExperienceStrategy(type: ProductType, md: MasterDocument): ProductExperienceStrategy {
  const strategy: ProductExperienceStrategy = {
    type,
    objective: md.identity.goal || "Objetivo não definido",
    primaryActions: md.features.modules.slice(0, 3),
    secondaryActions: ["Configurações", "Perfil"],
    mainEntities: md.features.modules.map(m => m.replace(/s$/, '')),
    navigationStructure: "TOPBAR",
    informationArchitecture: {
      hierarchy: ["Home", ...md.features.modules],
      criticalFlows: ["Acesso", "Execução de Tarefa Principal"]
    },
    stateRequirements: ["DEFAULT", "LOADING", "EMPTY", "ERROR", "SUCCESS"],
    onboardingRequired: false
  };

  switch (type) {
    case "SAAS_PRODUCT":
    case "WEB_APPLICATION":
      strategy.navigationStructure = "SIDEBAR";
      strategy.onboardingRequired = true;
      strategy.informationArchitecture.criticalFlows = ["Login", "Onboarding", "Dashboard", "Create Entity", "Analyze Data"];
      strategy.stateRequirements.push("PERMISSION_DENIED", "DISABLED", "HOVER");
      break;

    case "DASHBOARD":
      strategy.navigationStructure = "SIDEBAR";
      strategy.informationArchitecture.criticalFlows = ["Monitor Metrics", "Respond to Alerts", "Generate Reports"];
      strategy.stateRequirements.push("EMPTY", "LOADING", "SUCCESS");
      break;

    case "ECOMMERCE":
      strategy.navigationStructure = "TOPBAR";
      strategy.informationArchitecture.criticalFlows = ["Discover Product", "Add to Cart", "Checkout"];
      strategy.stateRequirements.push("EMPTY_CART", "OUT_OF_STOCK", "SUCCESS_ORDER");
      break;

    case "MARKETING_LANDING":
    case "INSTITUTIONAL_WEBSITE":
      strategy.navigationStructure = "TOPBAR";
      strategy.informationArchitecture.criticalFlows = ["Brand Discovery", "Value Proposition", "Conversion/CTA"];
      break;
  }

  return strategy;
}
