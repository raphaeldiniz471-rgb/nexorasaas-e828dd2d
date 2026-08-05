/**
 * NEXORA — Serializador canônico de JSON (fonte única).
 *
 * Garante que documentos semanticamente equivalentes produzam exatamente a
 * mesma string, independentemente da ordem das chaves (ex.: PostgreSQL JSONB
 * reordena propriedades). Arrays preservam a ordem original.
 */
export function canonicalJsonStringify(value) {
    return serialize(value);
}
function serialize(value) {
    if (value === null)
        return "null";
    const t = typeof value;
    if (t === "string")
        return JSON.stringify(value);
    if (t === "boolean")
        return value ? "true" : "false";
    if (t === "number")
        return Number.isFinite(value) ? JSON.stringify(value) : "null";
    if (t === "bigint")
        return JSON.stringify(value.toString());
    if (t === "undefined" || t === "function" || t === "symbol")
        return "null";
    if (Array.isArray(value)) {
        return `[${value.map((v) => serialize(v)).join(",")}]`;
    }
    if (value instanceof Date)
        return JSON.stringify(value.toISOString());
    const obj = value;
    const keys = Object.keys(obj)
        .filter((k) => obj[k] !== undefined)
        .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${serialize(obj[k])}`).join(",")}}`;
}
