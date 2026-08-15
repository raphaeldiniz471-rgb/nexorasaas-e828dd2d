import { type CreativeConstraintRegistryV23, validateBlueprint } from "./creative-constraints";
import { runOfficialUiCompositionStage } from "./project-pipeline.server";

/**
 * Executa a composição de UI com validação de restrições (Deviation Lock).
 * Se o blueprint violar restrições HARD, ele força a recomposição.
 */
export function runCompositionWithEnforcement(
  spec: Record<string, unknown>,
  category: string,
  nichePack: any,
  variant: string,
  retryCount = 0
): Record<string, unknown> {
  const out = runOfficialUiCompositionStage(spec, category, nichePack, variant);
  const constraints = (spec as any).constraints as CreativeConstraintRegistryV23;

  if (constraints && (out as any).blueprint) {
    const ok = validateBlueprint((out as any).blueprint, constraints);
    if (!ok && retryCount < 3) {
      // Recomposição com variação de seed para tentar satisfazer restrições
      const newVariant = `${variant}::retry::${retryCount + 1}`;
      return runCompositionWithEnforcement(spec, category, nichePack, newVariant, retryCount + 1);
    }
  }

  return out;
}
