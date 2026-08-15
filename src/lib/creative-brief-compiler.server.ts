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
  visualStrategy?: {
    composition?: "grid" | "flex" | "bento" | "asymmetric";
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
  return {
    objective: md.identity?.goal || "Desenvolvimento de Solução Digital",
    audience: md.identity?.audience || "Público Geral",
    positioning: md.identity?.positioning || "standard",
    valueProposition: md.identity?.valueProposition || md.identity?.description || "",
    tone: md.branding?.tone || "Professional",
    visualDirection: md.branding?.styles?.join(", ") || "Modern",
    constraints: md.rules?.prohibitedElements || [],
    intentMap: {
      hero: md.identity.positioning === "premium" ? "Premium Impact" : "Direct Conversion",
      composition: "Strategic Visual Rhythm",
      motion: "Meaningful Interaction"
    },
    visualStrategy: {
      composition: "bento",
      density: "balanced",
      tokens: {
        colors: md.branding?.brandName ? { primary: "#3B82F6" } : {}, // Fallback se colors não existirem
        typography: { heading: md.branding?.typography || "Inter" },
        spacing: { base: "1rem" },
        radius: "0.5rem"
      },
      motion: { personality: "subtle", intensity: 5 }
    },
    contentStrategy: {
      hierarchy: md.features?.modules?.map((m, i) => ({ id: m, importance: 10 - i, role: "feature" })) || [],
      priorityMap: {}
    }
  };
}
