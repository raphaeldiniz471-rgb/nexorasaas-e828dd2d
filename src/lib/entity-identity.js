/**
 * NEXORA — Identidade canônica de entidade.
 *
 * Fonte ÚNICA de verdade para o nome físico/lógico de uma entidade em toda a
 * plataforma (Feature Engine, Database Engine, AI Orchestration, Frontend).
 * Nenhum motor pode derivar nome de tabela/entidade por conta própria.
 */
/** Slug snake_case sem acentos. */
export const entitySlug = (s) => String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
/** Singularização determinística (pt-BR simplificado). */
export const singularize = (s) => {
    const v = String(s ?? "");
    if (/[õo]es$/i.test(v))
        return v.replace(/[õo]es$/i, "ao");
    if (/[ãa]es$/i.test(v))
        return v.replace(/[ãa]es$/i, "ao");
    if (/ais$/i.test(v))
        return v.replace(/ais$/i, "al");
    if (/eis$/i.test(v))
        return v.replace(/eis$/i, "el");
    if (/is$/i.test(v))
        return v.replace(/is$/i, "il");
    if (/ns$/i.test(v))
        return v.replace(/ns$/i, "m");
    if (/res$|zes$|ses$/i.test(v))
        return v.replace(/es$/i, "");
    return v.replace(/s$/i, "");
};
/**
 * Identidade canônica compartilhada: mesma entrada ⇒ mesmo identificador em
 * qualquer motor. É também o nome físico da tabela.
 */
export const canonicalEntityKey = (name) => entitySlug(singularize(String(name ?? "").trim())) || "registro";
/** Alias explícito para uso em contexto de banco. */
export const canonicalTableName = canonicalEntityKey;
