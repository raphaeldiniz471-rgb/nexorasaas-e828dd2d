/** Normaliza a planta de entidades devolvida pela IA para `Requirements` (puro). Inválido → null. */
import { formulasFor, type Entity, type Field, type FieldType, type Requirements } from "../structure";

export type AiEntity = { label: string; singular: string; fields: Array<{ label: string; type: string; required: boolean; options: string[] | null }> };
const TYPES: FieldType[] = ["text", "email", "phone", "number", "money", "date", "datetime", "status", "longtext"];
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "f_$1").slice(0, 40);

export function normalizeAiEntities(raw: AiEntity[] | null | undefined, prompt: string): Requirements | null {
  if (!Array.isArray(raw)) return null;
  const entities: Entity[] = [];
  for (const r of raw) {
    const s = slug(String(r?.label ?? ""));
    if (!s || s.length < 2 || entities.some((e) => e.slug === s)) continue;
    const seen = new Set(["id", "user_id", "created_at"]);
    const fields: Field[] = [];
    for (const f of r.fields ?? []) {
      const n = slug(String(f?.label ?? ""));
      if (!n || seen.has(n)) continue;
      seen.add(n);
      const type = (TYPES.includes(f.type as FieldType) ? f.type : "text") as FieldType;
      const options = type === "status" ? (f.options ?? []).map((o) => String(o).slice(0, 40)).filter(Boolean).slice(0, 8) : undefined;
      fields.push({ name: n, label: String(f.label).slice(0, 40), type: type === "status" && !options?.length ? "text" : type, required: fields.length === 0 || !!f.required, options: options?.length ? options : undefined });
      if (fields.length >= 12) break;
    }
    if (fields.length < 2) continue;
    fields.push(...formulasFor(prompt, fields));
    entities.push({ slug: s, label: String(r.label).slice(0, 40), singular: String(r.singular || r.label).slice(0, 40), fields });
    if (entities.length >= 8) break;
  }
  if (!entities.length) return null;
  return {
    entities,
    routes: [
      { path: "/painel", view: "painel", label: "Painel", auth: true },
      ...entities.map((e) => ({ path: `/${e.slug}`, view: `ent_${e.slug}`, label: e.label, auth: true })),
      { path: "/planos", view: "planos", label: "Planos", auth: false },
      { path: "/conta", view: "conta", label: "Conta", auth: false },
    ],
  };
}
