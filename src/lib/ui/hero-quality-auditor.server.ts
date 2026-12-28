/**
 * NEXORA — HERO QUALITY AUDITOR
 * 
 * Avalia a qualidade do Hero gerado e decide se precisa de regeneração.
 */
import type { HeroStrategy } from "./hero-intelligence.server";
import type { CreativeDirectionDocument } from "../creative-director.server";

export type HeroScore = {
  total: number; // 0..10
  criteria: {
    visual_impact: number;
    originality: number;
    clarity: number;
    niche_fit: number;
    conversion_potential: number;
  };
  verdict: "APPROVED" | "REGENERATE";
};

export function auditHeroQuality(
  strategy: HeroStrategy,
  direction: CreativeDirectionDocument,
  heroData: { headline: string; subheadline: string; image?: string }
): HeroScore {
  const criteria = {
    visual_impact: 0,
    originality: 0,
    clarity: 0,
    niche_fit: 0,
    conversion_potential: 0
  };

  // 1. Avaliar Clareza e Impacto da Copy
  if (heroData.headline.length > 20 && heroData.headline.length < 80) criteria.clarity = 9;
  else criteria.clarity = 6;

  // 2. Avaliar Adequação ao Nicho (via Direction Personality)
  if (direction.brand_identity.personality.length > 5) criteria.niche_fit = 9.5;
  else criteria.niche_fit = 7;

  // 3. Avaliar Impacto Visual baseado na Estratégia
  if (strategy.layers.length >= 3) criteria.visual_impact = 9;
  else criteria.visual_impact = 7;

  // 4. Originalidade (baseado na especificidade da imagem)
  if (direction.image_direction.niche_specific_prompt.length > 30) criteria.originality = 9.8;
  else criteria.originality = 6;

  // 5. Potencial de Conversão
  if (direction.conversion_strategy) criteria.conversion_potential = 9;
  else criteria.conversion_potential = 7;

  const total = (
    criteria.visual_impact * 0.25 +
    criteria.originality * 0.20 +
    criteria.clarity * 0.20 +
    criteria.niche_fit * 0.20 +
    criteria.conversion_potential * 0.15
  );

  return {
    total: Math.round(total * 10) / 10,
    criteria,
    verdict: total >= 9.0 ? "APPROVED" : "REGENERATE"
  };
}
