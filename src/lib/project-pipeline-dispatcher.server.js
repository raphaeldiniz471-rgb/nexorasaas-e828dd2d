import { runSaasPipeline } from "./saas-pipeline.server";
import { resolveProjectType } from "./project-type-router.server";
import { runApplicationPipeline } from "./application-engine.server";
export function dispatchProjectPipeline(prompt, initialSpec, _category, _userId) {
    const { route, intent } = resolveProjectType(prompt, initialSpec);
    // O intent é injetado no spec para persistência e lock do tipo durante o pipeline
    if (initialSpec && typeof initialSpec === "object") {
        initialSpec.projectIntent = intent;
    }
    if (route === "application") {
        return { kind: intent, intent, engine: "ApplicationEngine", outcome: runApplicationPipeline(prompt, initialSpec) };
    }
    return {
        kind: intent,
        intent,
        engine: route === "website" ? "WebsitePipeline" : "SaaSPipeline",
        outcome: runSaasPipeline(prompt, initialSpec),
    };
}
export const PipelineDispatcher = { dispatchProjectPipeline };
