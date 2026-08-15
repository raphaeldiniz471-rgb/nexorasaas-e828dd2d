/**
 * NEXORA — PROJECT TYPE ROUTER (Fase 9).
 * Autoridade única de roteamento: APPLICATION | SAAS | WEBSITE.
 *
 * Prioridade:
 *   1. Persistent Intent Lock (spec.projectIntent)
 *   2. Explicit Application Intent ("aplicativo", "app", "aplicação")
 *   3. Explicit SaaS Intent
 *   4. Website Intent
 *   5. fallback seguro (saas)
 */
import { classifyProjectIntent, detectExplicitApplicationIntent, } from "./project-intent-classifier";
export function resolveProjectType(prompt, existingSpec) {
    const spec = (existingSpec ?? {});
    const locked = spec["projectIntent"]
        || (spec["intention"]?.intent);
    if (locked) {
        // FASE 6 — INTENT LOCK HARDENING
        const intent = String(locked).toLowerCase() === "application" ? "application" : locked;
        // Log de autoridade do lock
        console.log(`[IntentLock] AUTHORITY_LOCK_ACTIVE: intent=${intent} route=${toRoute(intent)}`);
        return { route: toRoute(intent), intent, source: "intent_lock" };
    }
    if (detectExplicitApplicationIntent(prompt)) {
        return { route: "application", intent: "application", source: "explicit_application" };
    }
    const classified = classifyProjectIntent(prompt) ?? "saas";
    if (classified === "application")
        return { route: "application", intent: classified, source: "explicit_application" };
    if (classified === "website")
        return { route: "website", intent: classified, source: "website" };
    if (classified === "saas")
        return { route: "saas", intent: classified, source: "explicit_saas" };
    return { route: toRoute(classified), intent: classified, source: "fallback" };
}
function toRoute(intent) {
    if (intent === "application")
        return "application";
    if (intent === "website")
        return "website";
    return "saas"; // marketplace/internal/ecommerce seguem o pipeline SaaS
}
/** APPLICATION nunca executa entrevista. */
export function requiresInterview(prompt, existingSpec) {
    return resolveProjectType(prompt, existingSpec).route === "saas";
}
export const ProjectTypeRouter = { resolveProjectType, requiresInterview };
