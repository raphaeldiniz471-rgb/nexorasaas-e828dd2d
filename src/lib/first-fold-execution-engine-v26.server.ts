import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ExperienceHypothesisV25 } from "./open-ended-experience-engine-v25.server";
import { BusinessDNA } from "./business-model-representation.server";

export class FirstFoldExecutionEngineV26 {
  static deriveFirstFold(dna: BusinessDNA, hypothesis: ExperienceHypothesisV25): any {
    const isImmersive = dna.visualImportance === "immersive";
    
    return {
      layout: isImmersive ? "IMMERSIVE_ATMOSPHERIC" : "EDITORIAL_NARRATIVE",
      sovereignty: true,
      rules: [
        "no-generic-hero",
        "dna-driven-visual-hierarchy"
      ]
    };
  }
}
