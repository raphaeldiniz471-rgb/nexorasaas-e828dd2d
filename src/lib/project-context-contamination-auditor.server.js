import { getArchitecturalKnowledge } from "./architectural-knowledge.server";
// Tokens que indicam domínios, mas podem ser legítimos se o contexto permitir.
const AMBIGUOUS_TOKENS = [
    "pricing", "subscription", "plan", "billing", "checkout",
    "payment", "invoice", "account", "user", "tenant",
    "home", "signup", "login", "landing", "marketing", "funnel"
];
/**
 * NEXORA PHASE 3 — CONTEXT SCORE ENGINE
 * Avalia a pureza do projeto e rastreia a proveniência de cada elemento.
 */
export async function auditProjectContamination(intent, spec, traceLog = []) {
    // Normalizar intent para DetailedIntent
    let detailed;
    if (typeof intent === "string") {
        detailed = { intent: intent, landingEnabled: intent !== "application" };
    }
    else if (intent && typeof intent === "object" && "intent" in intent) {
        detailed = intent;
    }
    else {
        // Fallback para tipos desconhecidos ou nulos
        detailed = { intent: "saas", landingEnabled: true };
    }
    const isApplication = detailed.intent === "application";
    const findings = [];
    let score = 100;
    const knowledge = await getArchitecturalKnowledge(detailed.intent);
    // 1. Validar Intent Immutability & Trace Origins
    if (Array.isArray(traceLog)) {
        for (const trace of traceLog) {
            if (trace.intent !== detailed.intent) {
                findings.push({
                    key: "intent_mutation",
                    value: { original: detailed.intent, mutant: trace.intent },
                    reason: "INTENT_MUTATION_DETECTED: O intent foi alterado durante o pipeline.",
                    level: "CONTAMINATED",
                    trace
                });
                score -= 50;
            }
            if (isApplication && trace.provenance === "SAAS_SPEC") {
                findings.push({
                    key: "unauthorized_provenance",
                    value: trace.provenance,
                    reason: "SAAS_SPEC_IN_APPLICATION: Injeção de especificação SaaS em projeto APPLICATION.",
                    level: "CONTAMINATED",
                    trace
                });
                score -= 30;
            }
        }
    }
    // 2. Auditoria de Páginas & Seções (Baseline R24)
    const pages = spec?.frontend?.screens ?? [];
    for (const page of pages) {
        const slug = (page.route || page.name || "").toLowerCase();
        // Bloqueio de injeção automática de landing em APPLICATION
        if (isApplication && !detailed.landingEnabled && (slug.includes("home") || slug.includes("landing"))) {
            findings.push({
                key: "automatic_landing_injection",
                value: slug,
                reason: "UNAUTHORIZED_LANDING_INJECTION: Landing page detectada em APPLICATION sem solicitação do usuário.",
                level: "CONTAMINATED"
            });
            score -= 40;
        }
    }
    return {
        ok: score >= 70 && !findings.some(f => f.level === "CONTAMINATED"),
        level: score < 50 ? "CONTAMINATED" : score < 80 ? "WARNING" : "SAFE",
        score,
        findings,
        explanation: `Auditoria de contaminação Nexora V3 — Score: ${score}`,
        policyVersion: 3,
        traceLog
    };
}
/**
 * Sanitiza a especificação de um aplicativo para garantir pureza.
 */
export function sanitizeApplicationSpec(spec) {
    if (!spec)
        return spec;
    const clean = { ...spec };
    // Remove camadas comerciais indevidas se existirem
    if (clean.landing)
        delete clean.landing;
    if (clean.pricing)
        delete clean.pricing;
    if (clean.plans)
        delete clean.plans;
    // Limpa navigation de links externos/marketing
    if (clean.navigation?.items) {
        clean.navigation.items = clean.navigation.items.filter((item) => {
            const label = (item.label || "").toLowerCase();
            const slug = (item.slug || "").toLowerCase();
            return !["home", "landing", "pricing", "planos", "preços"].includes(label) &&
                !["home", "landing", "pricing", "planos"].includes(slug);
        });
    }
    return clean;
}
