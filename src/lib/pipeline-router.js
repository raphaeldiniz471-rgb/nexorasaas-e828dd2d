/**
 * NEXORA PIPELINE ROUTER — entrypoint único do criador.
 * Decide entre SYSTEM-FIRST (generateAndPersistSystem) e WEB/LANDING (chatBuilder).
 */
import { classifyProjectIntent } from "./project-intent-classifier";
export const SYSTEM_CATEGORIES = ["ecommerce", "saas", "dashboard", "marketplace", "internal", "application"];
export const WEB_CATEGORIES = ["website", "landing", "web"];
export function isSystemCategory(c) {
    const cat = normalizePipelineCategory(c);
    return !!cat && SYSTEM_CATEGORIES.includes(cat);
}
export function isWebCategory(c) {
    const cat = normalizePipelineCategory(c);
    return !!cat && WEB_CATEGORIES.includes(cat);
}
export function normalizePipelineCategory(c) {
    const value = (c ?? "").toLowerCase().trim();
    if (!value)
        return null;
    if (["web", "landing", "website", "institucional", "site"].includes(value))
        return "website";
    if (["app", "aplicativo", "application"].includes(value))
        return "application";
    if (["saas", "software", "plataforma"].includes(value))
        return "saas";
    if (["loja", "ecommerce"].includes(value))
        return "ecommerce";
    return value;
}
export function inferPipelineCategory(prompt) {
    return classifyProjectIntent(prompt);
}
export async function pipelineRouter(deps) {
    const { prompt, projectId, category, runSystem, runWeb } = deps;
    const intent = classifyProjectIntent(prompt);
    const normalized = normalizePipelineCategory(category) || intent;
    if (!normalized)
        throw new Error("CATEGORY_REQUIRED");
    // 11. REGRA DE PRIORIDADE: Classificação explícita decide o pipeline.
    if (isSystemCategory(normalized)) {
        return runSystem({ projectId, prompt, category: normalized });
    }
    return runWeb({ projectId, prompt });
}
