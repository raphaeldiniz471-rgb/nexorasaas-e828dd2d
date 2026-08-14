/**
 * SAAS SIMULATION MANIFEST — fonte oficial da VALIDAÇÃO PRÉ-ENTREGA.
 *
 * Produzido pelo SaaS Simulation Engine a partir do Business Runtime Manifest
 * (+ Schema Manifest + Frontend Manifest) e consumido pelo Autonomous QA Agent.
 *
 *   Business Runtime → Database Intelligence → Frontend/UI
 *                    → SaaS Simulation → Autonomous QA → Publicação
 *
 * Nenhum teste existe sem `objective`, `input`, `expectedResult` e `evidence`.
 */
/** Slug estável (mesma normalização dos demais manifests). */
export function simulationSlug(name) {
    return (name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
}
/** Teste só é válido com objetivo, entrada, resultado esperado e evidência. */
export function simulationTestValid(t) {
    return (!!t &&
        t.objective.trim().length > 0 &&
        t.input.trim().length > 0 &&
        t.expectedResult.trim().length > 0 &&
        Array.isArray(t.evidence) &&
        t.evidence.length > 0);
}
