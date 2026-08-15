import { BusinessDNA } from "./business-model-representation.server";

export interface ExperienceArchitecture {
  rhythm: "fast" | "moderate" | "slow" | "variable";
  density: "compact" | "balanced" | "spacious";
  visualAlternation: boolean;
  contentDepth: "shallow" | "medium" | "deep";
  hierarchy: "flat" | "linear" | "modular" | "complex";
  informationPerViewport: "low" | "medium" | "high";
  visualIntensity: "subtle" | "vibrant" | "bold";
  pauseMoments: number[]; // index of blocks
  conversionMoments: number[];
  proofMoments: number[];
  discoveryMoments: number[];
  firstFoldBehavior: "editorial" | "split-screen" | "immersive" | "product-first" | "typography-first" | "asymmetric" | "catalog-first" | "dashboard-first" | "statement-first" | "visual-gallery" | "offer-first";
  narrativeProgression: string[];
}

export function deriveExperience(dna: BusinessDNA): ExperienceArchitecture {
  // Logic to derive experience from DNA
  const isPremium = dna.trustRequirement === "extreme" || dna.visualImportance === "immersive";
  
  return {
    rhythm: isPremium ? "slow" : "moderate",
    density: isPremium ? "spacious" : "balanced",
    visualAlternation: true,
    contentDepth: dna.decisionComplexity === "high" ? "deep" : "medium",
    hierarchy: "modular",
    informationPerViewport: dna.informationDensity,
    visualIntensity: dna.visualImportance === "immersive" ? "bold" : "subtle",
    pauseMoments: [2, 5],
    conversionMoments: [dna.salesCycle === "short" ? 1 : 6],
    proofMoments: [3, 4],
    discoveryMoments: [0, 2],
    firstFoldBehavior: deriveFirstFold(dna),
    narrativeProgression: deriveNarrative(dna)
  };
}

function deriveFirstFold(dna: BusinessDNA): ExperienceArchitecture["firstFoldBehavior"] {
  if (dna.visualImportance === "immersive") return "immersive";
  if (dna.businessModel === "authority-driven") return "statement-first";
  if (dna.businessModel === "product-led") return "product-first";
  if (dna.businessType.includes("restaurante")) return dna.salesCycle === "instant" ? "offer-first" : "visual-gallery";
  return "typography-first";
}

function deriveNarrative(dna: BusinessDNA): string[] {
  // Dynimcally build narrative architecture instead of fixed templates
  if (dna.businessModel === "experience-driven") {
    return ["Atmosphere", "Signature Experience", "Discovery", "Social Proof", "Action"];
  }
  if (dna.businessModel === "authority-driven") {
    return ["Authority", "Expertise", "Proof", "Methodology", "Credentials", "Action"];
  }
  return ["Problem", "Solution", "Capabilities", "Proof", "Action"];
}
