/**
 * NEXORA — Identidade canônica de entidade.
 *
 * Fonte ÚNICA de verdade para o nome físico/lógico de uma entidade em toda a
 * plataforma (Feature Engine, Database Engine, AI Orchestration, Frontend).
 * Nenhum motor pode derivar nome de tabela/entidade por conta própria.
 */

/** Slug snake_case sem acentos. */
export const entitySlug = (s: string): string =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** Singularização determinística (pt-BR simplificado). */
export const singularize = (s: string): string =>
  String(s ?? "")
    .replace(/oes$/i, "ao")
    .replace(/ns$/i, "m")
    .replace(/s$/i, "");

/**
 * Identidade canônica compartilhada: mesma entrada ⇒ mesmo identificador em
 * qualquer motor. É também o nome físico da tabela.
 */
export const canonicalEntityKey = (name: string): string =>
  entitySlug(singularize(String(name ?? "").trim())) || "registro";

/** Alias explícito para uso em contexto de banco. */
export const canonicalTableName = canonicalEntityKey;
