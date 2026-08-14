/**
 * NEXORA — BUSINESS-FIT ARCHITECT (V15)
 * 
 * Deriva arquitetura do site a partir do modelo de negócio.
 */
import { type ProjectIntent } from "./ui-intent-composer.server";
import { type CreativeThesis } from "./creative-thesis-engine-v15.server";

export interface BusinessArchitecture {
  journey: string[];
  priorityPages: string[];
  conversionLogic: string;
}

export class BusinessFitArchitect {
  static design(i: ProjectIntent, thesis: CreativeThesis): BusinessArchitecture {
    const isSaaS = i.category === "saas" || i.modules.length > 3;
    
    if (isSaaS) {
      return {
        journey: ["Problema", "Produto", "Mecanismo", "Prova", "Preço", "Conversão"],
        priorityPages: ["Home", "Features", "Preços", "Sobre"],
        conversionLogic: "Product-led growth"
      };
    }
    
    return {
      journey: ["Autoridade", "Abordagem", "Provas", "Contato"],
      priorityPages: ["Home", "Sobre", "Contato"],
      conversionLogic: "Consultative"
    };
  }
}
