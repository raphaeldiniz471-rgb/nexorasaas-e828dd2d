import { type CreativeBlueprint } from "./creative-blueprint";
import { type CompositionStrategy } from "./composition-strategies-v14";
import { type RenderedStructuralFingerprint } from "./geometric-structural-forensics-v13";

export class UiCompositionEnforcerV14 {
  static enforce(blueprint: CreativeBlueprint, strategy: CompositionStrategy): CreativeBlueprint {
    // V14: Garantir que a geometria do Blueprint respeita a estratégia
    if (blueprint.designSystem) {
      const arch = blueprint.designSystem.architecture as any;
      if (arch) {
        // Container Sovereignty
        arch.grid = strategy.gridModel;
        arch.rhythm = strategy.rhythmModel === 'slow' ? 'airy' : strategy.rhythmModel === 'fast' ? 'dense' : 'balanced';
        
        // Hero Strategy
        arch.hero = strategy.heroComposition;
      }
    }

    // Aplicar a estratégia em cada bloco da landing
    if (blueprint.landing?.blocks) {
      blueprint.landing.blocks = blueprint.landing.blocks.map((block: any) => ({
        ...block,
        composition: {
          layoutMode: strategy.layoutMode,
          containerModel: strategy.containerModel,
          gridModel: strategy.gridModel,
          alignmentModel: strategy.alignmentModel,
          densityModel: strategy.densityModel
        }
      }));
    }

    return blueprint;
  }

  static auditDrift(strategy: CompositionStrategy, fingerprint: RenderedStructuralFingerprint): boolean {
    // Detecção de COMPOSITION_DRIFT (V14 - Requisito 15)
    
    // Simplificado: se o fingerprint divergir da intenção geométrica da estratégia
    const containerDrift = strategy.containerModel === 'full_bleed' && fingerprint.fullWidthElements === 0;
    const gridDrift = strategy.gridModel === '3_column' && !fingerprint.columnCounts.includes(3);
    
    return containerDrift || gridDrift;
  }
}
