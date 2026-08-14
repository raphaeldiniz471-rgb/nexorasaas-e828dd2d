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
    // 1. Map Business Model from Intent
    const model: BusinessModel = {
      businessType: intent.niche || intent.category,
      offer: intent.goal,
      audience: intent.audience,
      acquisitionModel: intent.category === "saas" ? "self-serve" : "consultative",
      buyingIntent: intent.goal.toLowerCase().includes("venda") ? "high" : "medium",
      purchaseComplexity: intent.modules.length > 5 ? "high" : "medium",
      trustRequirement: intent.category.includes("juridico") ? "critical" : "high",
      decisionFactors: intent.kpis || [],
      objections: [],
      proofRequirements: ["testimonials", "metrics"],
      conversionGoal: intent.goal,
      salesCycle: "medium",
      priceSensitivity: "normal",
      visualImportance: intent.niche.includes("restaurante") ? "critical" : "high",
      productComplexity: intent.modules.length > 3 ? "medium" : "low",
      competitiveDifferentiator: intent.automations.join(", ")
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
