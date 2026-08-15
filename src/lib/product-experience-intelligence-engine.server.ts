import { MasterDocument } from "./master-document.server";
import { detectProductType, type ProductType } from "./product-type-detector.server";
import { deriveExperienceStrategy, type ProductExperienceStrategy } from "./product-experience-strategy.server";
import { CreativeOrchestrator } from "./creative-orchestrator.server";

export interface ProductExperienceState {
  type: ProductType;
  strategy: ProductExperienceStrategy;
  uxScore: number;
  findings: string[];
}

/**
 * NEXORA V36 — PRODUCT EXPERIENCE INTELLIGENCE ENGINE.
 * Cérebro especializado em UX e Estratégia de Produto.
 */
export class ProductExperienceEngine {
  async process(projectId: string, md: MasterDocument, orchestrator: CreativeOrchestrator): Promise<ProductExperienceState> {
    const type = detectProductType(md);
    const strategy = deriveExperienceStrategy(type, md);
    
    orchestrator.recordDecision("V36_PRODUCT_ENGINE", "P1", "Product Type Classification", { type });
    orchestrator.recordDecision("V36_PRODUCT_ENGINE", "P2", "UX Strategy Mapping", strategy);

    return {
      type,
      strategy,
      uxScore: 0, // Calculado posteriormente pelo auditor
      findings: []
    };
  }

  /**
   * Adapta o spec do projeto baseado na inteligência de produto.
   */
  adaptSpec(currentSpec: any, experience: ProductExperienceState): any {
    const spec = { ...currentSpec };
    spec.productExperience = experience;
    
    // Injeta regras de navegação se não houver conflito P0
    if (!spec.navigationStructure) {
      spec.navigationStructure = experience.strategy.navigationStructure;
    }

    // Garante que estados de interação existam no design system
    if (spec.designSystem) {
      spec.designSystem.interactionStates = experience.strategy.stateRequirements;
    }

    return spec;
  }
}
