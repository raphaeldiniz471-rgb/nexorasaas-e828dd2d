import { MasterDocument } from "./master-document.server";

export interface CreativeBrief {
  objective: string;
  audience: string;
  positioning: string;
  valueProposition: string;
  tone: string;
  visualDirection: string;
  constraints: string[];
  intentMap: Record<string, string>;
  projectType?: string;
  siteArchitecture?: string;
  siteMap?: any;
  visualStrategy?: {
    composition?: "grid" | "flex" | "bento" | "asymmetric" | "editorial";
    density?: "compact" | "spacious" | "balanced";
    tokens?: {
      colors?: Record<string, string>;
      typography?: Record<string, any>;
      spacing?: Record<string, string | number>;
      radius?: string;
      shadows?: string[];
    };
    motion?: {
      personality?: string;
      intensity?: number;
    };
  };
  contentStrategy?: {
    hierarchy?: Array<{ id: string; importance: number; role: string }>;
    priorityMap?: Record<string, number>;
  };
}

export async function compileCreativeBrief(md: MasterDocument): Promise<CreativeBrief> {
  const isPremium = md.identity.positioning === "premium" || md.identity.positioning === "luxury";
  const styles = md.branding?.styles || [];
  
  // NEXORA V35 — Inteligência de Composição Baseada em DNA
  const composition = styles.includes("Bento") ? "bento" 
    : styles.includes("Editorial") ? "editorial"
    : isPremium ? "asymmetric" 
    : "grid";

  const density = md.identity.sophistication === "high" ? "spacious" 
    : md.identity.sophistication === "low" ? "compact" 
    : "balanced";

  // Mapeamento de Intenção Real (V35)
  const intentMap: Record<string, string> = {
    hero: isPremium ? "Cinematic Emotional Impact" : "High Conversion Direct Action",
    composition: `${composition.toUpperCase()} Rhythm`,
    motion: md.branding?.personality?.includes("Tech") ? "Kinetic Energy" : "Subtle Fluidity",
    art: `Contextual ${md.identity.niche} assets`
  };

  return {
    objective: md.identity?.goal || "Desenvolvimento de Solução Digital",
    audience: md.identity?.audience || "Público Geral",
    positioning: md.identity?.positioning || "standard",
    valueProposition: md.identity?.valueProposition || md.identity?.description || "",
    tone: md.branding?.tone || "Professional",
    visualDirection: styles.join(", ") || "Modern",
    constraints: md.rules?.prohibitedElements || [],
    intentMap,
    projectType: (md.identity as any).projectType,
    siteArchitecture: (md.identity as any).siteArchitecture,
    siteMap: (md.identity as any).siteMap,
    visualStrategy: {
      composition,
      density,
      tokens: {
        colors: md.branding?.palette ? { primary: md.branding.palette } : { primary: "#3B82F6" },
        typography: { 
          heading: md.branding?.typography || "Inter",
          body: "Inter",
          scale: isPremium ? "fluid" : "standard"
        },
        spacing: { base: density === "spacious" ? "1.5rem" : "1rem" },
        radius: isPremium ? "1rem" : "0.5rem"
      },
      motion: { 
        personality: intentMap.motion, 
        intensity: isPremium ? 7 : 5 
      }
    },
    contentStrategy: {
      hierarchy: md.features?.modules?.map((m, i) => ({ 
        id: m, 
        importance: md.identity.mainOffer === m ? 10 : (8 - i), 
        role: "feature" 
      })) || [],
      priorityMap: {}
    }
  };
}
