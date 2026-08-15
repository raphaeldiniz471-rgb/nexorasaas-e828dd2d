/**
 * NEXORA V37 — DESIGN INTENT MODEL.
 * Representação estruturada da intenção criativa original.
 */
import { type MasterDocument } from "./master-document.server";
import { type CreativeBrief } from "./creative-brief-compiler.server";

export interface DesignIntentState {
  layout: {
    composition: "grid" | "flex" | "bento" | "asymmetric" | "editorial";
    density: "compact" | "spacious" | "balanced";
    hierarchy: Array<{ id: string; importance: number; role: string }>;
  };
  tokens: {
    colors: Record<string, string>;
    typography: Record<string, any>;
    spacing: Record<string, string | number>;
    radius: string;
    shadows: string[];
  };
  motion: {
    personality: string;
    intensity: number;
  };
  responsive: {
    breakpoints: number[];
    behavior: string;
  };
  interaction: {
    states: string[];
    feedbackType: string;
  };
  contentPriority: Record<string, number>;
}

export function captureDesignIntent(md: MasterDocument, brief: CreativeBrief): DesignIntentState {
  // Traduz o Master Document e o Creative Brief para um modelo de intenção puro
  return {
    layout: {
      composition: brief.visualStrategy?.composition || "bento",
      density: brief.visualStrategy?.density || "balanced",
      hierarchy: brief.contentStrategy?.hierarchy || [],
    },
    tokens: {
      colors: brief.visualStrategy?.tokens?.colors || {},
      typography: brief.visualStrategy?.tokens?.typography || {},
      spacing: brief.visualStrategy?.tokens?.spacing || {},
      radius: brief.visualStrategy?.tokens?.radius || "0.5rem",
      shadows: brief.visualStrategy?.tokens?.shadows || [],
    },
    motion: {
      personality: brief.visualStrategy?.motion?.personality || "subtle",
      intensity: brief.visualStrategy?.motion?.intensity || 5,
    },
    responsive: {
      breakpoints: [320, 360, 390, 414, 768, 1024, 1280, 1440, 1920],
      behavior: "fluid",
    },
    interaction: {
      states: ["hover", "focus", "active", "disabled"],
      feedbackType: "tactile",
    },
    contentPriority: brief.contentStrategy?.priorityMap || {},
  };
}
