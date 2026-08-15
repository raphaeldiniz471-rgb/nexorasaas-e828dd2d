/**
 * NEXORA V33 — RESPONSIVE INTELLIGENCE ENGINE
 * 
 * Camada de inteligência responsável por decidir a estratégia de responsividade,
 * tipografia fluida e recomposição de layout baseada no espaço disponível.
 * 
 * Preserva V29, V30, V31 e V32.
 */
import { Architecture } from "./design-architecture-engine";
import { ProjectIntent, UiBlock } from "./ui-intent-composer.server";
import { CreativeDirectionDocument } from "./creative-director.server";
import { SectionComposition, PageComposition } from "./page-composition-engine.server";
import { MotionStrategy } from "./motion-strategy-engine.server";
import { ArtDirectionStrategy, AssetConfig } from "./art-direction-engine.server";

export type ViewportTarget = "mobile" | "tablet" | "laptop" | "desktop" | "wide";

export type ResponsiveScale = {
  fontSize: string;
  lineHeight: string;
  letterSpacing: string;
  maxWidth?: string;
  margin?: string;
  padding?: string;
};

export type ResponsiveStrategy = {
  typography: {
    fluid: boolean;
    scales: Record<ViewportTarget, ResponsiveScale>;
  };
  layout: {
    grid: Record<ViewportTarget, number>;
    gap: Record<ViewportTarget, string>;
    padding: Record<ViewportTarget, string>;
  };
  navigation: {
    type: Record<ViewportTarget, "fixed" | "sticky" | "hidden" | "hamburger" | "minimal">;
    breakpoint: string;
  };
  motion: {
    intensity: Record<ViewportTarget, number>; // 0-1
    enabled: Record<ViewportTarget, boolean>;
  };
};

export type BlockResponsiveConfig = {
  priority: "P0" | "P1" | "P2" | "P3";
  reorder?: Record<ViewportTarget, number>;
  visibility: Record<ViewportTarget, boolean>;
  adaptation: {
    pattern: Record<ViewportTarget, string>;
    alignment: Record<ViewportTarget, "left" | "center" | "right">;
  };
};

/**
 * Decide a estratégia global de Responsividade do projeto.
 */
export function decideResponsiveStrategy(
  intent: ProjectIntent,
  direction: CreativeDirectionDocument,
  arch: Architecture,
  composition: PageComposition
): ResponsiveStrategy {
  const isHighEnd = intent.sophistication === "high" || direction.brand_identity.sophistication_level === "high";
  
  return {
    typography: {
      fluid: true,
      scales: {
        mobile: { fontSize: "0.875rem", lineHeight: "1.5", letterSpacing: "-0.01em", maxWidth: "100%" },
        tablet: { fontSize: "1rem", lineHeight: "1.5", letterSpacing: "-0.01em", maxWidth: "90%" },
        laptop: { fontSize: "1rem", lineHeight: "1.6", letterSpacing: "0", maxWidth: "1200px" },
        desktop: { fontSize: "1.125rem", lineHeight: "1.6", letterSpacing: "0", maxWidth: "1440px" },
        wide: { fontSize: "1.25rem", lineHeight: "1.6", letterSpacing: "0.01em", maxWidth: "1800px" },
      }
    },
    layout: {
      grid: { mobile: 1, tablet: 2, laptop: 12, desktop: 12, wide: 12 },
      gap: { mobile: "1rem", tablet: "1.5rem", laptop: "2rem", desktop: "2.5rem", wide: "3rem" },
      padding: { mobile: "1.5rem", tablet: "3rem", laptop: "6rem", desktop: "8rem", wide: "12rem" },
    },
    navigation: {
      type: { mobile: "hamburger", tablet: "hamburger", laptop: "sticky", desktop: "sticky", wide: "fixed" },
      breakpoint: "1024px"
    },
    motion: {
      intensity: { mobile: 0.3, tablet: 0.6, laptop: 1.0, desktop: 1.0, wide: 1.0 },
      enabled: { mobile: isHighEnd, tablet: true, laptop: true, desktop: true, wide: true }
    }
  };
}

/**
 * Define a configuração responsiva de um bloco específico.
 */
export function applyResponsiveToBlock(
  block: UiBlock,
  strategy: ResponsiveStrategy,
  sectionComp: SectionComposition,
  index: number
): BlockResponsiveConfig {
  const isFirst = index === 0;
  
  // Mapeamento de prioridade
  let priority: BlockResponsiveConfig["priority"] = "P1";
  if (isFirst || block.kind === "hero" || block.kind === "cta") priority = "P0";
  else if (block.kind === "features" || block.kind === "benefits") priority = "P1";
  else if (block.kind === "testimonials") priority = "P2";
  else priority = "P3";

  const config: BlockResponsiveConfig = {
    priority,
    visibility: {
      mobile: priority !== "P3",
      tablet: true,
      laptop: true,
      desktop: true,
      wide: true
    },
    adaptation: {
      pattern: {
        mobile: "stacked",
        tablet: (sectionComp.pattern as string) === "grid" ? "grid-2" : "stacked",
        laptop: sectionComp.pattern,
        desktop: sectionComp.pattern,
        wide: sectionComp.pattern
      },
      alignment: {
        mobile: "center",
        tablet: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment,
        laptop: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment,
        desktop: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment,
        wide: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment
      }
    }
  };

  // Lógica específica para Hero
  if (block.kind === "hero") {
    config.adaptation.pattern.mobile = "centered-content";
    config.adaptation.alignment.mobile = "center";
  }

  return config;
}
