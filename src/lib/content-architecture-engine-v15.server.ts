/**
 * NEXORA — CONTENT ARCHITECTURE ENGINE (V15)
 * 
 * Decisão de conteúdo antes da forma.
 */
import { type ProjectIntent } from "./ui-intent-composer.server";
import { type CreativeThesis } from "./creative-thesis-engine-v15.server";

export interface ContentSection {
  purpose: string;
  businessReason: string;
  userQuestion: string;
  requiredContent: string[];
  conversionRole: string;
  visualPriority: number;
}

export class ContentArchitectureEngine {
  static plan(i: ProjectIntent, thesis: CreativeThesis): ContentSection[] {
    // Decisão estruturada do que deve existir
    return [
      {
        purpose: "Problema/Solução",
        businessReason: "Alinhar expectativas",
        userQuestion: "Isso resolve meu problema?",
        requiredContent: ["Headline", "Subheadline", "Imagem"],
        conversionRole: "Retenção",
        visualPriority: 1
      }
    ];
  }
}
