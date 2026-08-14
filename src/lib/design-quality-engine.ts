
import { type Architecture, h32 } from "./design-architecture-engine";
import { type ProjectIntent } from "./ui-intent-composer.server";

export type DesignQualityScore = {
  composition: number;
  typography: number;
  spacing: number;
  hierarchy: number;
  originality: number;
  businessFit: number;
  total: number;
};

export type DesignCritique = {
  score: DesignQualityScore;
  weaknesses: string[];
  recommendations: string[];
};

/**
 * AGENCY DESIGN QUALITY ENGINE V9
 * Auditoria e Refinamento de Design Level-5.
 */
export class DesignQualityEngine {
  static analyze(
    arch: Architecture,
    intent: ProjectIntent,
    blueprint: any
  ): DesignCritique {
    const weaknesses: string[] = [];
    const recommendations: string[] = [];


    // 1. Spacing Quality Analyzer
    const spacingScore = this.analyzeSpacing(arch, intent, weaknesses);
    
    // 2. Composition Quality (Diversity vs Template Collision)
    const compositionScore = this.analyzeComposition(arch, blueprint, weaknesses);
    
    // 3. Typographic Direction
    const typoScore = this.analyzeTypography(arch, intent, weaknesses);

    // 4. Business Fit
    const businessScore = this.analyzeBusinessFit(arch, intent, weaknesses);

    const total = Math.round(
      (spacingScore * 0.2) + 
      (compositionScore * 0.3) + 
      (typoScore * 0.2) + 
      (businessScore * 0.3)
    );

    return {
      score: {
        composition: compositionScore,
        typography: typoScore,
        spacing: spacingScore,
        hierarchy: total,
        originality: 90, // Placeholder for V9
        businessFit: businessScore,
        total
      },
      weaknesses,
      recommendations: this.generateRecommendations(weaknesses)
    };
  }

  private static analyzeSpacing(arch: Architecture, intent: ProjectIntent, weaknesses: string[]): number {
    let score = 95;
    if (arch.rhythm === "dense" && intent.niche?.toLowerCase().includes("premium")) {
      score -= 15;
      weaknesses.push("SPACING_COMPRESSED_PREMIUM: Nicho premium exige ritmo 'airy' ou 'balanced'.");
    }
    return score;
  }

  private static analyzeComposition(arch: Architecture, blueprint: any, weaknesses: string[]): number {
    let score = 98;
    const blockKinds = (blueprint?.blocks ?? []).map((b: any) => b.kind);
    const cardCount = blockKinds.filter((k: string) => k.includes("card") || k.includes("grid")).length;
    
    if (cardCount > 4) {
      score -= 20;
      weaknesses.push("EXCESSIVE_CARDS: Layout repetitivo com excesso de estruturas modulares.");
    }
    
    if (arch.grid === "single" && blockKinds.length > 6) {
      score -= 10;
      weaknesses.push("MONOTONOUS_GRID: Grid 'single' em página longa causa fadiga visual.");
    }

    return score;
  }

  private static analyzeTypography(arch: Architecture, intent: ProjectIntent, weaknesses: string[]): number {
    let score = 96;
    if (arch.typeScale === "utility" && intent.niche?.toLowerCase().includes("editorial")) {
      score -= 20;
      weaknesses.push("TYPO_SCALE_MISMATCH: Editorial exige escala 'display' ou 'editorial'.");
    }
    return score;
  }

  private static analyzeBusinessFit(arch: Architecture, intent: ProjectIntent, weaknesses: string[]): number {
    let score = 97;
    // SaaS B2B sem metrics ou features
    if (intent.category === "saas" && !intent.modules.length) {
      score -= 30;
      weaknesses.push("BUSINESS_FIT_LOW: SaaS sem demonstração de funcionalidades.");
    }
    return score;
  }

  private static generateRecommendations(weaknesses: string[]): string[] {
    return weaknesses.map(w => `FIX_${w}`);
  }
}
