/**
 * NEXORA — CREATIVE THESIS ENGINE (V15)
 * 
 * Transforma briefing em diretrizes estratégicas.
 */
import { type ProjectIntent } from "./ui-intent-composer.server";

export interface CreativeThesis {
  businessType: string;
  targetAudience: string;
  primaryGoal: string;
  conversionAction: string;
  emotionalTone: string;
  brandPersonality: string;
  visualLanguage: string;
  competitivePositioning: string;
  contentPriority: string;
  informationPriority: string;
  trustRequirements: string;
  visualPriority: string;
  interactionPriority: string;
  structuralRequirements: string;
  forbiddenPatterns: string[];
  requiredElements: string[];
  experienceModel: string;
}

export class CreativeThesisEngine {
  static generate(i: ProjectIntent): CreativeThesis {
    // Implementação da extração de tese baseada no Intent
    return {
      businessType: i.business || i.niche || "SaaS",
      targetAudience: i.audience || "usuários corporativos",
      primaryGoal: i.goal || "conversão",
      conversionAction: i.linkIntent?.intentDetected ? "direcionar para link" : "capturar lead",
      emotionalTone: "profissional",
      brandPersonality: "confiável",
      visualLanguage: "moderna",
      competitivePositioning: "solução completa",
      contentPriority: i.modules.join(", "),
      informationPriority: "funcional",
      trustRequirements: "dados isolados, segurança",
      visualPriority: "limpeza",
      interactionPriority: "facilidade",
      structuralRequirements: "fluxo claro",
      forbiddenPatterns: i.constraints?.prohibitedPatterns || [],
      requiredElements: i.landingElements,
      experienceModel: "product-led"
    };
  }
}
