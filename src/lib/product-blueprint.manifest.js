/**
 * SAAS BLUEPRINT MANIFEST — fonte ESTRATÉGICA entre negócio e interface.
 *
 * Produzido pelo Product Reasoning Engine a partir do Documento Mestre e
 * consumido pelo UI Composer. Nenhuma decisão entra aqui sem `why` +
 * `evidence` (referência textual ao Documento Mestre).
 */
/** Bloco de UI só é aceito quando tem propósito + evidência. */
export function isJustified(v) {
    return !!v && typeof v.why === "string" && v.why.trim().length > 0
        && Array.isArray(v.evidence) && v.evidence.length > 0;
}
/** Slug estável para comparar módulos entre manifests. */
export function moduleSlug(name) {
    return (name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}
