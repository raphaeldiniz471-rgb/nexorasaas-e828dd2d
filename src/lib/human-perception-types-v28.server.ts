import { z } from "zod";

export const TemplateSurvivalFingerprintV28Schema = z.object({
  gridStructure: z.string(),
  spacingRhythm: z.array(z.number()),
  densityMap: z.array(z.number()),
  elementRatios: z.array(z.number()),
  compositionHash: z.string()
});

export type TemplateSurvivalFingerprintV28 = z.infer<typeof TemplateSurvivalFingerprintV28Schema>;

export const V28QualityMetricsSchema = z.object({
  humanPerception: z.number().min(0).max(100),
  commercialClarity: z.number().min(0).max(100),
  visualHierarchy: z.number().min(0).max(100),
  premiumPerception: z.number().min(0).max(100),
  mobileHumanQuality: z.number().min(0).max(100),
  businessRecognition: z.number().min(0).max(100),
  aiAestheticRisk: z.number().min(0).max(100),
  cognitiveLoad: z.number().min(0).max(100),
  templateSurvival: z.number().min(0).max(100),
  renderedTransferability: z.number().min(0).max(100),
  firstFoldSimilarity: z.number().min(0).max(100),
  structuralOriginality: z.number().min(0).max(100),
  creativeCoherence: z.number().min(0).max(100),
});

export type V28QualityMetrics = z.infer<typeof V28QualityMetricsSchema>;

export interface V28AuditReport {
  version: "V28";
  status: "BLIND_HUMAN_REALITY_AUDIT";
  verdict: "PASS" | "FAIL";
  metrics: V28QualityMetrics;
  templateCollisions: string[];
  transferFailures: string[];
  firstCauses: string[];
  firstCollapsePoints: string[];
  failedProjects: string[];
  autoCorrections: number;
  regressions: string[];
  timestamp: string;
}
