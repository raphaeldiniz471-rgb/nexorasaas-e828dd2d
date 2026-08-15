/**
 * NEXORA — IMPACT-DRIVEN BRAIN SELECTION.
 *
 * Nenhum cérebro é removido do sistema: apenas não é EXECUTADO quando não
 * tem impacto no produto solicitado. A seleção é determinística (intent +
 * sinais do prompt/spec) e auditável.
 */
/** Cérebros exclusivos de produtos com camada de marketing/venda. */
const SAAS_ONLY_BRAINS = [
    "visual_reference_bank",
    "creative_brain",
    "landing_copywriter",
    "saas_presentation_audit",
    "pricing_engine",
    "seo_engine",
    "marketing_engine",
];
const ALL = [
    "niche_knowledge", "visual_reference_bank", "creative_brain", "landing_copywriter",
    "saas_presentation_audit", "originality_audit", "business_logic_inference",
    "pricing_engine", "seo_engine", "marketing_engine",
];
export function selectBrains(intent, spec = {}) {
    const normalized = String(intent || "saas").toLowerCase();
    const skipped = new Set();
    const reasons = {};
    if (normalized === "application") {
        for (const b of SAAS_ONLY_BRAINS) {
            skipped.add(b);
            reasons[b] = "APPLICATION_PIPELINE: cérebro exclusivo de SaaS/marketing sem impacto no aplicativo";
        }
        // Originalidade compara landings de nicho; aplicativo interno não tem par externo.
        skipped.add("originality_audit");
        reasons["originality_audit"] = "APPLICATION_PIPELINE: auditoria de originalidade é de camada pública";
    }
    // Deep audits pesados só em modo explícito (background/benchmark).
    if (spec["deepAudit"] === true) {
        skipped.delete("originality_audit");
        delete reasons["originality_audit"];
    }
    return {
        intent: normalized,
        executed: ALL.filter((b) => !skipped.has(b)),
        skipped: [...skipped],
        reasons,
        shouldRun: (brain) => !skipped.has(brain),
    };
}
