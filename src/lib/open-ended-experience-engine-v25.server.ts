import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BusinessDNA } from "./business-model-representation.server";

export interface ExperienceHypothesisV25 {
  experienceGoal: string;
  visitorStateBefore: string;
  visitorStateAfter: string;
  decisionJourney: string[];
  informationOrder: string[];
  trustMechanism: string;
  discoveryMechanism: string;
  conversionMechanism: string;
  visualEmphasis: "text" | "image" | "data" | "atmosphere";
  interactionModel: "linear" | "exploratory" | "immersive";
  contentDensity: "low" | "medium" | "high";
  rhythm: "slow" | "balanced" | "fast";
}

export class OpenEndedExperienceEngineV25 {
  static derive(dna: BusinessDNA): ExperienceHypothesisV25 {
    // Problem-First derivation logic
    // Instead of niche -> layout, we do DNA -> Emotional/Logical tension -> Experience Hypothesis
    
    const isHighTrust = dna.trustRequirement === "high" || dna.trustRequirement === "extreme";
    const isComplex = dna.decisionComplexity === "high";
    
    return {
      experienceGoal: isHighTrust ? "Build radical reassurance through evidence" : "Direct value discovery",
      visitorStateBefore: isHighTrust ? "Uncertain/Skeptical" : "Searching for solution",
      visitorStateAfter: isHighTrust ? "Confident/Authorized" : "Ready to act",
      decisionJourney: isComplex 
        ? ["Understanding context", "Risk mitigation", "Solution validation", "Expert validation"]
        : ["Instant recognition", "Benefit verification", "Action"],
      informationOrder: isHighTrust 
        ? ["Proof of capability", "Mechanism explanation", "Specific offer"]
        : ["Core promise", "Evidence", "Selection"],
      trustMechanism: isHighTrust ? "Methodological transparency" : "Social proof",
      discoveryMechanism: dna.visualImportance === "immersive" ? "Atmospheric immersion" : "Functional clarity",
      conversionMechanism: dna.salesCycle === "long" ? "Consultative dialogue" : "Direct transaction",
      visualEmphasis: dna.visualImportance === "immersive" ? "atmosphere" : "text",
      interactionModel: isComplex ? "exploratory" : "linear",
      contentDensity: dna.informationDensity,
      rhythm: isHighTrust ? "slow" : "fast"
    };
  }
}

export const getExperienceHypothesis = createServerFn({ method: "POST" })
  .handler(async (ctx) => {
    const schema = z.object({ dna: z.any() });
    const { dna } = schema.parse(ctx.data);
    return OpenEndedExperienceEngineV25.derive(dna as BusinessDNA);
  });
