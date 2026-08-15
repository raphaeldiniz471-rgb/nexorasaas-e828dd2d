import { composeUI } from "./ui-composer.server";
/** Erro bloqueante de estágio — nunca há continuação com spec parcial. */
export class PipelineStageBlockedError extends Error {
    code;
    stage;
    constructor(code, stage, detail) {
        super(`${code} [${stage}]: ${detail}`);
        this.code = code;
        this.stage = stage;
        this.name = "PipelineStageBlockedError";
    }
}
/**
 * ESTÁGIO OFICIAL ÚNICO de composição de UI. Falha = bloqueio imediato.
 * Sem try/catch, sem spec parcial, sem reparo.
 */
export function runOfficialUiCompositionStage(spec, category, nichePack, variant) {
    const out = composeUI(spec, category, nichePack ?? undefined, variant);
    const pages = out.blueprint?.pages;
    if (!Array.isArray(pages)) {
        throw new PipelineStageBlockedError("UI_COMPOSITION_FAILED", "ui_composer", "UI Composer não produziu blueprint.pages");
    }
    return out;
}
