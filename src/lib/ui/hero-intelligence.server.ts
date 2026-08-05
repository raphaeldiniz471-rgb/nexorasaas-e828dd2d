/**
 * NEXORA — HERO INTELLIGENCE LAYER
 * 
 * Define a estratégia visual e o conceito do Hero baseado no Creative Direction Document.
 */
import type { CreativeDirectionDocument } from "../creative-director.server";

export type HeroConcept = "cinematic" | "editorial" | "product" | "conversion";

export type HeroStrategy = {
  concept: HeroConcept;
  visual_intent: string;
  composition: string;
  lighting: string;
  typography_impact: "high" | "medium";
  motion_intensity: "subtle" | "refined";
  image_prompt_augmentation: string;
  layers: string[];
};

export function runHeroIntelligence(direction: CreativeDirectionDocument): HeroStrategy {
  const personality = direction.brand_identity.personality.toLowerCase();
  const designStyle = direction.brand_identity.design_style.toLowerCase();
  const prompt = (direction.source_prompt || "").toLowerCase();
  
  // 1. Definir Conceito Principal
  let concept: HeroConcept = "product"; // Default para SaaS
  
  // SOBERANIA DO PROMPT: Consulta direta a termos literais do usuário
  const isPremiumPrompt = prompt.includes("cinematográfico") || prompt.includes("sophisticated") || prompt.includes("sofisticado") || prompt.includes("premium");
  const isEditorialPrompt = prompt.includes("editorial") || prompt.includes("revista") || prompt.includes("negativo");

  if (isPremiumPrompt || personality.includes("premium") || personality.includes("luxo") || direction.brand_identity.sophistication_level === "high") {
    concept = "cinematic";
  } else if (isEditorialPrompt || designStyle.includes("editorial") || direction.typography_system.editorial_feel) {
    concept = "editorial";
  } else if (direction.conversion_strategy.includes("venda") || direction.conversion_strategy.includes("direta")) {
    concept = "conversion";
  }


  // 2. Definir Estratégia de Camadas e Composição
  const strategies: Record<HeroConcept, HeroStrategy> = {
    cinematic: {
      concept: "cinematic",
      visual_intent: "Imersão total e impacto visual através de luz e profundidade.",
      composition: "Centralizada ou regra dos terços com grande profundidade de campo.",
      lighting: "Cinematográfica, contra-luz suave, sombras suaves (soft shadows).",
      typography_impact: "high",
      motion_intensity: "refined",
      image_prompt_augmentation: "cinematic lighting, depth of field, 8k resolution, commercial photography, premium atmosphere",
      layers: ["glow-background", "main-visual", "floating-elements", "text-overlay"]
    },
    editorial: {
      concept: "editorial",
      visual_intent: "Elegância através do espaço negativo e tipografia arrojada.",
      composition: "Assimétrica, editorial, estilo revista premium.",
      lighting: "Luz de estúdio limpa e uniforme (clean studio lighting).",
      typography_impact: "high",
      motion_intensity: "subtle",
      image_prompt_augmentation: "minimalist studio photography, sharp focus, high fashion aesthetic, editorial composition",
      layers: ["clean-background", "asymmetric-visual", "typography-primary"]
    },
    product: {
      concept: "product",
      visual_intent: "Destaque total para o produto e sua interface.",
      composition: "Foco no centro ou perspectiva 3D do produto.",
      lighting: "Glow tecnológico, luzes neon sutis, reflexos de vidro.",
      typography_impact: "medium",
      motion_intensity: "refined",
      image_prompt_augmentation: "high-tech product shot, glassmorphism, soft glows, 3D render style, clean interface",
      layers: ["grid-background", "product-mockup", "glow-elements", "ui-fragments"]
    },
    conversion: {
      concept: "conversion",
      visual_intent: "Clareza absoluta e foco na ação imediata.",
      composition: "Direta, com elementos de confiança e proposta de valor em destaque.",
      lighting: "Vibrante e energética, alta visibilidade.",
      typography_impact: "high",
      motion_intensity: "subtle",
      image_prompt_augmentation: "lifestyle photography, friendly atmosphere, clear focus, high contrast, professional lighting",
      layers: ["vibrant-background", "action-visual", "trust-badges"]
    }
  };

  return strategies[concept];
}
