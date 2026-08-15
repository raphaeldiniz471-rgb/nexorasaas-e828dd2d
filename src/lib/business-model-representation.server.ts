export interface BusinessDNA {
  businessType: string;
  businessModel: "experience-driven" | "efficiency-driven" | "authority-driven" | "product-led" | "service-led";
  offerType: "product" | "service" | "subscription" | "experience";
  audience: string;
  customerIntent: "discovery" | "transactional" | "informational" | "navigational";
  buyingMotivation: string;
  trustRequirement: "low" | "medium" | "high" | "extreme";
  salesCycle: "instant" | "short" | "medium" | "long";
  decisionComplexity: "low" | "medium" | "high";
  purchaseFrequency: "once" | "rare" | "regular" | "high";
  visualImportance: "low" | "medium" | "high" | "immersive";
  informationDensity: "low" | "medium" | "high";
  conversionGoal: string;
  primaryCTA: string;
  secondaryCTA: string;
  proofType: string[];
  contentPriority: string[];
  emotionalDrivers: string[];
  functionalDrivers: string[];
  brandPersonality: string;
  positioning: string;
  competitiveContext: string;
}

export interface BusinessModel extends BusinessDNA {
  // Keeping backward compatibility if needed, but DNA is the new core
  offer: string;
  acquisitionModel: string;
  buyingIntent: string;
  purchaseComplexity: string;
  decisionFactors: string[];
  objections: string[];
  proofRequirements: string[];
  priceSensitivity: string;
  productComplexity: string;
  competitiveDifferentiator: string;
}
