/**
 * NEXORA V31 — PREMIUM MOTION & INTERACTION ENGINE
 * 
 * Camada de inteligência responsável por decidir a estratégia de movimento,
 * microinterações e narrativa de scroll a partir do Business Design DNA.
 */
import { Architecture } from "./design-architecture-engine";
import { ProjectIntent, UiBlock } from "./ui-intent-composer.server";
import { CreativeDirectionDocument } from "./creative-director.server";
import { SectionComposition, PageComposition } from "./page-composition-engine.server";

export type MotionPersonality = "minimal" | "editorial" | "tech" | "luxury" | "commercial";

export type InteractionState = {
  hover?: "scale" | "lift" | "shift" | "opacity" | "glow" | "underline" | "none";
  active?: "scale-in" | "opacity-low" | "none";
  tap?: "feedback" | "ripple" | "none";
};

export type MotionStrategy = {
  personality: MotionPersonality;
  reveal: {
    type: "fade" | "fade-up" | "fade-down" | "scale" | "blur" | "clip" | "none";
    duration: number;
    easing: string;
    stagger: number;
  };
  interactions: {
    button: InteractionState;
    card: InteractionState;
    link: InteractionState;
    image: { hover: "zoom" | "shift" | "parallax" | "none" };
  };
  scroll: {
    parallax: boolean;
    smooth: boolean;
    storytelling: boolean;
  };
  budget: {
    maxComplexity: number; // 0-100
    priorityElements: string[];
  };
};

/**
 * Decide a estratégia de movimento de uma página baseada no DNA e composição.
 */
export function decideMotionStrategy(
  intent: ProjectIntent,
  direction: CreativeDirectionDocument,
  arch: Architecture,
  composition: PageComposition
): MotionStrategy {
  const soph = intent.sophistication === "high" ? 1.2 : 1.0;
  const designStyle = direction.brand_identity.design_style;
  
  // Escolha de Personalidade
  let personality: MotionPersonality = "minimal";
  if (soph > 1.1) personality = "luxury";
  else if (designStyle === "editorial") personality = "editorial";
  else if (arch.designLanguage === "industrial" || arch.designLanguage === "workspace") personality = "tech";
  else if (arch.designLanguage === "commerce") personality = "commercial";

  // Reveal Defaults
  const revealMap: Record<MotionPersonality, MotionStrategy["reveal"]> = {
    minimal: { type: "fade", duration: 0.4, easing: "cubic-bezier(0.16, 1, 0.3, 1)", stagger: 0.05 },
    editorial: { type: "fade-up", duration: 0.8, easing: "cubic-bezier(0.25, 1, 0.5, 1)", stagger: 0.1 },
    tech: { type: "clip", duration: 0.3, easing: "ease-out", stagger: 0.03 },
    luxury: { type: "blur", duration: 1.2, easing: "cubic-bezier(0.22, 1, 0.36, 1)", stagger: 0.15 },
    commercial: { type: "fade-up", duration: 0.4, easing: "ease-in-out", stagger: 0.05 }
  };

  const strategy: MotionStrategy = {
    personality,
    reveal: revealMap[personality],
    interactions: {
      button: { hover: personality === "tech" ? "glow" : "lift", active: "scale-in" },
      card: { hover: personality === "luxury" ? "none" : "lift" },
      link: { hover: "underline" },
      image: { hover: personality === "luxury" ? "parallax" : "zoom" }
    },
    scroll: {
      parallax: personality === "luxury" || personality === "editorial",
      smooth: true,
      storytelling: soph > 1.1 && composition.global.rhythm === "narrative"
    },
    budget: {
      maxComplexity: personality === "minimal" ? 30 : 70,
      priorityElements: ["hero", "headline", "primary-cta", "feature-main"]
    }
  };

  return strategy;
}

/**
 * Aplica a estratégia de movimento a um bloco específico.
 */
export function applyMotionToBlock(
  block: UiBlock,
  strategy: MotionStrategy,
  composition: SectionComposition,
  index: number
): Record<string, any> {
  const isPriority = strategy.budget.priorityElements.includes(block.kind);
  const intensity = isPriority ? 1.0 : (strategy.budget.maxComplexity / 100);
  
  // V37_FINAL: MOTION_BUDGET Remediation
  // Clampa o stagger para evitar acúmulo excessivo em páginas longas.
  const maxStaggerClamp = 2.0; // segundos
  const rawDelay = (index * strategy.reveal.stagger) + (isPriority ? 0 : 0.2);
  const delay = Math.min(rawDelay, maxStaggerClamp);

  return {
    reveal: strategy.reveal.type !== "none" ? {
      ...strategy.reveal,
      duration: strategy.reveal.duration * intensity,
      delay
    } : null,
    hover: block.kind === "cta" ? strategy.interactions.button : (block.kind === "features" ? strategy.interactions.card : null),
    parallax: strategy.scroll.parallax && (block.kind === "hero" || block.kind === "cta")
  };
}

