/**
 * NEXORA — COMPONENT INTELLIGENCE LAYER
 * 
 * Decide qual composição visual melhor comunica a informação baseada no 
 * propósito estratégico e na direção criativa.
 */
import type { CreativeDirectionDocument } from "../creative-director.server";

export type ComponentComposition = 
  | "bento-grid" | "feature-showcase" | "split-layout" 
  | "interactive-cards" | "editorial-list" | "process-timeline" 
  | "asymmetric-composition" | "highlight-blocks" | "visual-metrics"
  | "floating-elements" | "masonry-gallery" | "horizontal-showcase";

export type ComponentStrategy = {
  composition: ComponentComposition;
  variation: "minimal" | "glass" | "dark" | "interactive";
  purpose: string;
  narrative_goal: string;
  emotion: string;
};

export function runComponentIntelligence(
  sectionKind: string,
  direction: CreativeDirectionDocument
): ComponentStrategy {
  const soph = direction.brand_identity.sophistication_level;
  const style = direction.brand_identity.design_style.toLowerCase();
  const prompt = (direction.source_prompt || "").toLowerCase();
  const purpose = direction.section_purpose[sectionKind] || "Comunicar valor";

  // 1. Decidir Variação Visual (Tokens Engine Integration)
  let variation: ComponentStrategy["variation"] = "minimal";
  
  // SOBERANIA DO PROMPT: Instruções literais sobre aparência (ex: glassmorphism, dark)
  if (prompt.includes("escuro") || prompt.includes("dark") || soph === "high" || style.includes("luxury")) variation = "dark";
  else if (prompt.includes("vidro") || prompt.includes("glass") || style.includes("glass") || style.includes("modern")) variation = "glass";
  else if (prompt.includes("interativo") || prompt.includes("animated") || style.includes("interactive")) variation = "interactive";


  // 2. Decidir Composição por Categoria e Contexto
  let composition: ComponentComposition = "interactive-cards"; // Fallback

  switch (sectionKind) {
    case "features":
    case "servicos":
      // SOBERANIA DO PROMPT: Prioridade para tipos de layout descritos pelo usuário
      if (prompt.includes("bento") || direction.layout_strategy.bento_layouts) composition = "bento-grid";
      else if (prompt.includes("assimétrico") || prompt.includes("asymmetric") || direction.layout_strategy.asymmetric_elements) composition = "asymmetric-composition";
      else composition = "feature-showcase";
      break;

    case "beneficios":
      composition = soph === "high" ? "visual-metrics" : "highlight-blocks";
      break;

    case "portfolio":
    case "galeria":
      // SOBERANIA DO PROMPT: Decisão editorial literal
      composition = (prompt.includes("editorial") || style.includes("editorial")) ? "masonry-gallery" : "horizontal-showcase";
      break;

    case "processo":
    case "como-funciona":
      composition = "process-timeline";
      break;

      
    case "testimonials":
    case "depoimentos":
      composition = "floating-elements";
      break;

    default:
      composition = "split-layout";
  }

  return {
    composition,
    variation,
    purpose,
    narrative_goal: getGoalFor(sectionKind),
    emotion: direction.brand_identity.emotion
  };
}

function getGoalFor(kind: string): string {
  const goals: Record<string, string> = {
    hero: "Impacto imediato e clareza da proposta de valor",
    about: "Gerar confiança e autoridade através da história",
    features: "Demonstrar valor prático e funcionalidade",
    testimonials: "Prova social e validação externa",
    pricing: "Clareza na oferta e redução de fricção",
    cta: "Conversão direta e senso de urgência"
  };
  return goals[kind] || "Comunicar informações relevantes";
}
