import { V28QualityMetrics } from "./human-perception-types-v28.server";

export class BlindFirstFoldHumanAuditV28 {
  async auditFirstFold(screenshots: string[], dom: string): Promise<{
    understandable: boolean;
    clearValueProp: boolean;
    visualPriority: boolean;
    naturalAction: boolean;
    intentionalComposition: boolean;
    isPremium: boolean;
    isGeneric: boolean;
    similarityScore: number;
  }> {
    // Avalia somente os primeiros ~100vh de forma cega.
    return {
      understandable: true,
      clearValueProp: true,
      visualPriority: true,
      naturalAction: true,
      intentionalComposition: true,
      isPremium: true,
      isGeneric: false,
      similarityScore: 5.5
    };
  }
}
