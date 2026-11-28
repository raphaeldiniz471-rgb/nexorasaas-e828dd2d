/** Normaliza a planta de entidades devolvida pela IA para `Requirements` (puro). Inválido → null. */
import { formulasFor, type DashWidget, type Entity, type Field, type FieldType, type Requirements } from "../structure";

export type AiEntity = { label: string; singular: string; view?: string; fields: Array<{ label: string; type: string; required: boolean; options: string[] | null }> };
const TYPES: FieldType[] = ["text", "email", "phone", "number", "money", "date", "datetime", "status", "longtext"];
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "f_$1").slice(0, 40);

export type AiDash = { entity: string; kind: string; title: string };

export const isPlansLabel = (l: string) => /^(planos?|pre[cç]os?|tabela de pre[cç]os|assinaturas? da plataforma|pacotes?)(\b|$)|planos?\s+(da|de)\s+(plataforma|assinatura|pre[cç]o)/i.test(l.trim());
export function normalizeAiEntities(raw: AiEntity[] | null | undefined, prompt: string, dashRaw?: AiDash[] | null): Requirements | null {
  if (!Array.isArray(raw)) return null;
  const entities: Entity[] = [];
  for (const r of raw) {
    const s = slug(String(r?.label ?? ""));
    if (!s || s.length < 2 || entities.some((e) => e.slug === s)) continue;
    // Planos/preços já têm tela comercial nativa: nunca viram cadastro (evita "Planos Plataforma" duplicado).
    if (isPlansLabel(String(r?.label ?? ""))) continue;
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
    const hasStatus = fields.some((f) => f.type === "status");
    const view = r.view === "kanban" && hasStatus ? "kanban" : r.view === "cards" ? "cards" : r.view === "master_detail" ? "master_detail" : r.view === "timeline" && fields.some((f) => f.type === "date" || f.type === "datetime") ? "timeline" : "table";
    entities.push({ slug: s, label: String(r.label).slice(0, 40), singular: String(r.singular || r.label).slice(0, 40), fields, view });
    if (entities.length >= 8) break;
  }
  if (!entities.length) return null;
  const dash: DashWidget[] = [];
  for (const d of dashRaw ?? []) {
    const en = entities.find((e) => e.slug === slug(String(d?.entity ?? "")) || e.label === d?.entity);
    if (!en || dash.length >= 4) continue;
    const kind = d.kind === "sum_money" || d.kind === "funnel" ? d.kind : "by_status";
    const ok = kind === "sum_money" ? en.fields.some((f) => f.type === "money") : en.fields.some((f) => f.type === "status");
    if (ok && !dash.some((x) => x.entity === en.slug && x.kind === kind)) dash.push({ entity: en.slug, kind, title: String(d.title || en.label).slice(0, 60) });
  }
  return {
    entities,
    dash,
    routes: [
      { path: "/painel", view: "painel", label: "Painel", auth: true },
      ...entities.map((e) => ({ path: `/${e.slug}`, view: `ent_${e.slug}`, label: e.label, auth: true })),
      { path: "/planos", view: "planos", label: "Planos", auth: false },
      { path: "/conta", view: "conta", label: "Conta", auth: false },
    ],
  };
}
