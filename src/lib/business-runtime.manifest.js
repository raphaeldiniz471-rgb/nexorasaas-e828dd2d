/**
 * BUSINESS RUNTIME MANIFEST — fonte oficial da LÓGICA OPERACIONAL do SaaS.
 *
 * Produzido pelo Business Runtime Intelligence Engine a partir do
 * Documento Mestre + SaaS Blueprint Manifest, e consumido pelo Database
 * Manifest, Backend/API e Frontend Manifest.
 *
 *   Documento Mestre → Product Reasoning → SaaS Blueprint
 *                    → Business Runtime → Database → Backend → Frontend → UI → QA
 *
 * Nenhuma entidade, regra, estado, workflow ou permissão entra aqui sem
 * `why` (por que existe) + `evidence` (o que no MD/Blueprint justifica).
 */
/** Slug estável (mesma normalização usada no Product Blueprint). */
export function runtimeSlug(name) {
    return (name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
}
/** Decisão só é válida com propósito e evidência reais. */
export function hasJustification(v) {
    return (!!v &&
        typeof v.why === "string" &&
        v.why.trim().length > 0 &&
        Array.isArray(v.evidence) &&
        v.evidence.length > 0);
}
