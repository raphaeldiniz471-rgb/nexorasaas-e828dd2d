/**
 * Nexora — ESTÁGIO OFICIAL DE COMPOSIÇÃO DE UI.
 *
 * Este módulo NÃO é um pipeline. É o único ponto de entrada autorizado para
 * o UI Composer. Toda materialização de `blueprint.pages` passa por aqui.
 *
 * O antigo `runProjectPipeline` (pipeline paralelo com Auto Repair e render
 * por NichePack) foi removido — a cadeia oficial é `runSaasPipeline`.
 */
import type { detectNiche } from "./niche-library.server";
import { composeUI } from "./ui-composer.server";

/** Erro bloqueante de estágio — nunca há continuação com spec parcial. */
export class PipelineStageBlockedError extends Error {
  constructor(readonly code: string, readonly stage: string, detail: string) {
    super(`${code} [${stage}]: ${detail}`);
    this.name = "PipelineStageBlockedError";
  }
}

/**
 * ESTÁGIO OFICIAL ÚNICO de composição de UI. Falha = bloqueio imediato.
 * Sem try/catch, sem spec parcial, sem reparo.
 */
export function runOfficialUiCompositionStage(
  spec: Record<string, unknown>,
  category: string,
  nichePack: ReturnType<typeof detectNiche> | undefined,
  variant: string,
): Record<string, unknown> {
  const out = composeUI(spec as never, category, nichePack ?? undefined, variant) as unknown as Record<string, unknown>;
  const pages = (out as { blueprint?: { pages?: unknown[] } }).blueprint?.pages;
  if (!Array.isArray(pages)) {
    throw new PipelineStageBlockedError(
      "UI_COMPOSITION_FAILED",
      "ui_composer",
      "UI Composer não produziu blueprint.pages",
    );
  }
  return out;
}
