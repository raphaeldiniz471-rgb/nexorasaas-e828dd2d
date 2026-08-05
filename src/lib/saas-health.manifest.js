/**
 * SAAS HEALTH MANIFEST — fonte oficial da INTELIGÊNCIA PÓS-PUBLICAÇÃO.
 *
 * Produzido pelo Feedback Intelligence Engine a partir de sinais REAIS
 * coletados no SaaS publicado (feedback por componente, erros, uso,
 * abandono, performance, conversão) e consumido pelo Evolution Agent.
 *
 *   Publicação → Feedback Intelligence → SaaS Health Manifest
 *              → Evolution Agent → Simulation → Autonomous QA → Nova versão
 *
 * Nenhuma recomendação existe sem `why` + `evidence` + `priority` +
 * `responsibleAgent`. Nenhum número é inventado: sem sinal, o campo fica
 * nulo/zero e o painel mostra "sem dados".
 */
export function healthSlug(name) {
    return (name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
}
/** Recomendação só é válida com motivo, evidência, prioridade e responsável. */
export function healthRecommendationValid(r) {
    return (!!r &&
        r.title.trim().length > 0 &&
        r.why.trim().length > 0 &&
        Array.isArray(r.evidence) &&
        r.evidence.length > 0 &&
        !!r.priority &&
        !!r.responsibleAgent);
}
