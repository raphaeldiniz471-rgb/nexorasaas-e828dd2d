import { z } from "zod";
import { BusinessDNA } from "./business-model-representation.server";

export const HumanPerceptionScoreSchema = z.object({
  score: z.number().min(0).max(100),
  grade: z.enum(["A", "B", "C", "D", "F"]),
  findings: z.array(z.string()),
  criticalFailures: z.array(z.string()),
});

export type HumanPerceptionScore = z.infer<typeof HumanPerceptionScoreSchema>;

export interface V27QualityMetrics {
  humanPerceptionQuality: number;
  visualHierarchy: number;
  compositionBalance: number;
  typographyQuality: number;
  readability: number;
  premiumPerception: number;
  businessClarity: number;
  conversionExperience: number;
  mobileHumanQuality: number;
  accessibilityQuality: number;
  sectionCoherence: number;
  creativeOriginality: number;
  creativeQuality: number;
  designPerceptionFidelity: number;
  aiAestheticRisk: number;
  templateSurvival: number;
  transplantability: number;
  executionDrift: number;
  geometricFidelity: number;
  cognitiveLoad: number;
  creativeRestraint: number;
  firstFoldHumanQuality: number;
  creativeCoherence: number;
}

export interface V27AuditReport {
  verdict: "PASS" | "FAIL" | "WARN" | "RECOMPOSITION";
  metrics: V27QualityMetrics;
  firstCause?: string;
  finalVerdict: string;
  timestamp: string;
}
