/**
 * SCHEMA MANIFEST — fonte oficial da ARQUITETURA DE DADOS do SaaS gerado.
 *
 * Produzido pelo Database Intelligence Engine 2.0 a partir do
 * Business Runtime Manifest (+ SaaS Blueprint + Architecture Manifest) e
 * consumido pela materialização física (Supabase/PostgreSQL), APIs e Frontend.
 *
 *   Business Runtime Manifest → Schema Reasoning → Schema Manifest
 *                             → Supabase PostgreSQL → APIs e Frontend
 *
 * Nenhuma tabela, coluna, constraint, índice, trigger ou policy existe sem
 * `why` (por que existe) + `evidence` (regra operacional que originou).
 */
/** Slug estável de tabela/coluna (snake_case inglês-safe). */
export function schemaSlug(name) {
    return (name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
}
/** Decisão de schema só é válida com propósito e evidência reais. */
export function schemaJustified(v) {
    return (!!v &&
        typeof v.why === "string" &&
        v.why.trim().length > 0 &&
        Array.isArray(v.evidence) &&
        v.evidence.length > 0);
}
