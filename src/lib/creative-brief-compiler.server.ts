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
}

export async function compileCreativeBrief(md: MasterDocument): Promise<CreativeBrief> {
  return {
    objective: md.identity.goal || "Desenvolvimento de Solução Digital",
    audience: md.identity.audience || "Público Geral",
    positioning: md.identity.positioning || "standard",
    valueProposition: md.identity.valueProposition || md.identity.description || "",
    tone: md.branding.tone || "Professional",
    visualDirection: md.branding.styles.join(", ") || "Modern",
    constraints: md.rules.prohibitedElements || [],
    intentMap: {
      hero: md.identity.positioning === "premium" ? "Premium Impact" : "Direct Conversion",
      composition: "Strategic Visual Rhythm",
      motion: "Meaningful Interaction"
    }
  };
}
