import { ProjectIntent } from "./ui-intent-composer.server";
import { BusinessModel } from "./business-model-representation.server";
import { ConversionLogicEngine, ConversionStep } from "./conversion-logic-engine.server";

export interface BusinessContentSection {
  sectionId: string;
  businessPurpose: string;
  narrativeRole: string;
  emotionalObjective: string;
  businessEvidence: string;
  conversionContribution: number;
  informationRequired: string[];
  customerQuestion: string;
}

export interface GeneratedArchitecture {
  businessModel: BusinessModel;
  conversionSteps: ConversionStep[];
  sections: BusinessContentSection[];
}

export class BusinessContentArchitectureGenerator {
  static generate(intent: ProjectIntent): GeneratedArchitecture {
    // 1. Map Business Model from Intent (V23 DNA Evolution)
    const model: BusinessModel = {
      // Legacy compatibility
      offer: intent.goal,
      acquisitionModel: intent.category === "saas" ? "self-serve" : "consultative",
      buyingIntent: intent.goal.toLowerCase().includes("venda") ? "high" : "medium",
      purchaseComplexity: intent.modules.length > 5 ? "high" : "medium",
      decisionFactors: intent.kpis || [],
      objections: [],
      proofRequirements: ["testimonials", "metrics"],
      priceSensitivity: "normal",
      productComplexity: intent.modules.length > 3 ? "medium" : "low",
      competitiveDifferentiator: intent.automations.join(", "),
      
      // V23 DNA Fields
      businessType: intent.niche || intent.category,
      businessModel: intent.category === "saas" ? "product-led" : (intent.category.includes("juridico") ? "authority-driven" : "service-led"),
      offerType: intent.category === "saas" ? "subscription" : "service",
      audience: intent.audience,
      customerIntent: intent.goal.toLowerCase().includes("venda") ? "transactional" : "discovery",
      buyingMotivation: intent.description,
      trustRequirement: intent.category.includes("juridico") ? "extreme" : "high",
      salesCycle: "medium",
      decisionComplexity: intent.modules.length > 5 ? "high" : "medium",
      purchaseFrequency: "regular",
      visualImportance: intent.niche.includes("restaurante") ? "immersive" : "high",
      informationDensity: intent.description.length > 500 ? "high" : "medium",
      conversionGoal: intent.goal,
      primaryCTA: "Começar agora",
      secondaryCTA: "Ver demonstração",
      proofType: ["testimonials", "case-studies"],
      contentPriority: ["benefits", "features", "proof"],
      emotionalDrivers: ["trust", "efficiency"],
      functionalDrivers: ["automation", "scalability"],
      brandPersonality: "professional",
      positioning: "market leader",
      competitiveContext: "highly competitive"
    };

    // 2. Derive Conversion Logic
    const steps = ConversionLogicEngine.derive(model);

    // 3. Build Sections based on Logic
    const sections: BusinessContentSection[] = steps.map((step, index) => ({
      sectionId: step.label.toLowerCase(),
      businessPurpose: step.objective,
      narrativeRole: step.label,
      emotionalObjective: step.mentalState,
      businessEvidence: intent.problem || intent.description,
      conversionContribution: 100 - (index * 10),
      informationRequired: intent.modules.slice(0, 3),
      customerQuestion: step.mentalState
    }));

    return {
      businessModel: model,
      conversionSteps: steps,
      sections
    };
  }
}
