import { inferPipelineCategory, normalizePipelineCategory, } from "./pipeline-router";
import { detectNiche } from "./saas-niche-blueprints";
export function diagnoseCreator(input) {
    const prompt = (input.prompt || "").trim();
    const inferredCategory = inferPipelineCategory(prompt);
    const chosenCategory = normalizePipelineCategory(input.categoryChosen ?? null) ?? inferredCategory;
    const niche = detectNiche(prompt)?.slug ?? null;
    return {
        prompt,
        wantsSaas: prompt.toLowerCase().includes("saas"),
        inferredCategory,
        chosenCategory,
        niche,
        steps: [],
        rootCause: "NONE",
        recommendation: "Revisar logs do pipeline.",
    };
}
