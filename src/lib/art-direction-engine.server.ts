/**
 * NEXORA V32 — VISUAL ASSET & ART DIRECTION ENGINE
 * 
 * Camada de inteligência responsável por decidir a estratégia de imagens,
 * assets gráficos, crops responsivos e relevância semântica visual.
 */
function h32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

import { Architecture } from "./design-architecture-engine";
import { ProjectIntent, UiBlock } from "./ui-intent-composer.server";
import { CreativeDirectionDocument } from "./creative-director.server";
import { PageComposition, SectionComposition } from "./page-composition-engine.server";
import { MotionStrategy } from "./motion-strategy-engine.server";

export type AssetRole = 
  | "hero" | "product" | "service" | "result" | "editorial" 
  | "social-proof" | "background" | "decorative" | "process" 
  | "portfolio" | "cta";

export type AssetHierarchy = "primary" | "secondary" | "supporting" | "decorative";

export type ArtDirectionStrategy = {
  personality: string;
  visualLanguage: {
    photography: string;
    graphic: string;
    composition: "minimal" | "complex" | "dynamic" | "structured";
    lighting: "natural" | "studio" | "high-contrast" | "soft" | "dramatic";
  };
  treatment: {
    contrast: number; // 0-100
    saturation: number; // 0-100
    temperature: "warm" | "cold" | "neutral";
    sharpness: "crisp" | "soft" | "dreamy";
  };
  density: {
    maxAssetsPerPage: number;
    preferredAssetFrequency: number; // 0-1
  };
  fallback: {
    type: "typography" | "abstract" | "geometric" | "ui-mockup" | "none";
    intensity: number;
  };
};


export type AssetConfig = {
  role: AssetRole;
  hierarchy: AssetHierarchy;
  relevanceScore: number;
  layout: {
    aspectRatio: string;
    objectFit: "cover" | "contain";
    objectPosition: string;
    responsiveCrops: Record<string, { ratio: string; position: string }>;
  };
  fallback: {
    type: "typography" | "abstract" | "geometric" | "ui-mockup" | "none";
    intensity: number;
  };
};

/**
 * Decide a estratégia global de Direção de Arte do projeto.
 */
export function decideArtDirection(
  intent: ProjectIntent,
  direction: CreativeDirectionDocument,
  arch: Architecture,
  composition: PageComposition,
  motion: MotionStrategy
): ArtDirectionStrategy {
  const soph = intent.sophistication === "high" ? 1.2 : 1.0;
  const niche = (intent.niche || "").toLowerCase();
  
  // Decisão de Personalidade Base
  let personality = direction.brand_identity.personality || "professional";
  
  const strategy: ArtDirectionStrategy = {
    personality,
    visualLanguage: {
      photography: niche.includes("saas") ? "interface-led" : "lifestyle",
      graphic: arch.designLanguage === "minimal" ? "vector-clean" : "textured",
      composition: soph > 1.1 ? "dynamic" : "structured",
      lighting: soph > 1.1 ? "dramatic" : "natural"
    },
    treatment: {
      contrast: soph > 1.1 ? 70 : 50,
      saturation: arch.designLanguage === "commerce" ? 80 : 40,
      temperature: "neutral",
      sharpness: "crisp"
    },
    density: {
      maxAssetsPerPage: 8,
      preferredAssetFrequency: soph > 1.1 ? 0.4 : 0.7
    },
    fallback: {
      type: "abstract",
      intensity: 0.5
    }
  };


  // Aesthetic Collision Remediation — SaaS / Tech Pivot Logic (V37_FINAL)
  // Evita a convergência excessiva para 'Minimal' em nichos SaaS.
  if (niche.includes("saas") || niche.includes("tecnologia")) {
    const pivotSeed = (h32(`${intent.name || 'saas'}|pivot`) % 100) / 100;
    
    if (soph > 1.1) {
      strategy.visualLanguage.photography = "luxury-tech";
      strategy.personality = "luxury-tech";
      strategy.treatment.contrast = 85;
      strategy.fallback.type = "abstract";
    } else if (pivotSeed > 0.7) {
      // Pivot: GLASSMORPHISM / FUTURISTIC
      strategy.visualLanguage.photography = "futuristic-interface";
      strategy.treatment.temperature = "cold";
      strategy.fallback.type = "ui-mockup";
      strategy.personality = "futuristic";
    } else if (pivotSeed > 0.4) {
      // Pivot: DATA-DRIVEN / TECHNICAL
      strategy.visualLanguage.photography = "data-visualization";
      strategy.visualLanguage.graphic = "textured";
      strategy.treatment.saturation = 30;
      strategy.personality = "technical";
    } else {
      // Standard SaaS: Interface-led
      strategy.visualLanguage.photography = "product-interface";
      strategy.fallback.type = "ui-mockup";
      strategy.personality = "minimal";
    }
  } else if (niche.includes("restaurante") || niche.includes("gastronomia")) {
    strategy.visualLanguage.photography = "gastronomic";
    strategy.treatment.temperature = "warm";
    strategy.treatment.saturation = 85;
  } else if (niche.includes("clinica") || niche.includes("saude")) {
    strategy.visualLanguage.lighting = "soft";
    strategy.treatment.saturation = 30;
    strategy.personality = "trustworthy";
  } else if (niche.includes("barbearia") || niche.includes("barber")) {
    // V37 Premium Hospitality
    strategy.visualLanguage.lighting = "dramatic";
    strategy.visualLanguage.photography = "editorial-portrait";
    strategy.treatment.temperature = "cold";
    strategy.treatment.contrast = 95;
    strategy.treatment.saturation = 20; // Black & White sophisticated feel
    strategy.personality = "premium-rebel";
  }


  return strategy;
}

/**
 * Define o papel e a configuração de um asset para um bloco específico.
 */
export function applyArtDirectionToBlock(
  block: UiBlock,
  strategy: ArtDirectionStrategy,
  sectionComp: SectionComposition,
  index: number
): AssetConfig {
  const role = mapKindToRole(block.kind);
  const hierarchy = index === 0 ? "primary" : (sectionComp.hierarchy === "primary" ? "secondary" : "supporting");
  
  const config: AssetConfig = {
    role,
    hierarchy,
    relevanceScore: 100, // Inicial
    layout: {
      aspectRatio: hierarchy === "primary" ? "16/9" : "4/3",
      objectFit: "cover",
      objectPosition: "center",
      responsiveCrops: {
        mobile: { ratio: "1/1", position: "center" },
        desktop: { ratio: hierarchy === "primary" ? "21/9" : "16/9", position: "center" }
      }
    },
    fallback: {
      type: strategy.visualLanguage.graphic === "vector-clean" ? "abstract" : "geometric",
      intensity: 0.5
    }
  };

  // Inteligência de Crop & Aspect Ratio
  if (sectionComp.pattern === "bento") {
    config.layout.aspectRatio = "1/1";
  } else if (sectionComp.pattern === "cinematic") {
    config.layout.aspectRatio = "21/9";
    config.layout.objectFit = "cover";
  }

  return config;
}

function mapKindToRole(kind: string): AssetRole {
  const k = kind.toLowerCase();
  if (k === "hero") return "hero";
  if (k === "features" || k === "benefits") return "product";
  if (k === "testimonials" || k === "reviews") return "social-proof";
  if (k === "cta") return "cta";
  if (k === "process" || k === "how-it-works") return "process";
  return "editorial";
}
