/** Business intent is data, never executable code or a claim of runtime support. */
import { z } from "zod";
import type { Requirements } from "../structure";

const name = z.string().trim().min(1).max(80).refine((s) => !/<\/?[a-z][^>]*>|javascript:|\b(?:document\.|window\.|function\s*\()/i.test(s), "Código não permitido");
const key = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const ref = z.object({ entity: name, field: name }).strict();
const stage = z.object({ field: name, value: name }).strict();
export const businessSchema = z.object({
  version: z.literal("nexora.business.v1"),
  requirements: z.array(z.object({
    id: key, evidence: z.string().trim().min(1).max(1200),
    status: z.enum(["specified", "needs_input", "unsupported"]),
    screens: z.array(key).max(24),
    fields: z.array(ref).max(24),
    capabilities: z.array(key).max(16),
    question: z.string().trim().min(1).max(600).nullable(),
  }).strict()).min(1).max(48),
  relations: z.array(z.object({ id: key, from: ref, to: name, cardinality: z.literal("many_to_one"), onDelete: z.literal("restrict") }).strict()).max(24),
  checklists: z.array(z.object({ id: key, entity: name, parentRelation: key, itemField: name, checkedField: name, checkedValue: name }).strict()).max(12),
  attachments: z.array(z.object({ id: key, entity: name, label: name, media: z.enum(["image", "document"]) }).strict()).max(12),
  rules: z.array(z.object({
    id: key, entity: name, when: z.enum(["record_change", "scheduled"]),
    left: name, operator: z.enum(["gte", "gt", "lte", "lt", "eq", "neq"]),
    right: z.object({ field: name.nullable(), literal: z.union([z.number().finite(), name]).nullable(), evidence: z.string().min(1).max(600).nullable() }).strict(),
    effect: z.literal("alert"), message: name,
  }).strict()).max(16),
  // Read natively from literal clauses; absent in contracts saved before cross-module effects existed.
  effects: z.array(z.discriminatedUnion("kind", [
    z.object({ id: key, kind: z.literal("adjust"), entity: name, relation: key, quantity: name, target: name, direction: z.enum(["decrease", "increase"]), when: stage.nullable(), evidence: z.string().trim().min(1).max(1200) }).strict(),
    z.object({ id: key, kind: z.literal("create"), entity: name, when: stage, target: name, set: z.array(z.object({ field: name, from: z.enum(["field", "record", "today", "now", "literal"]), value: name.nullable() }).strict()).min(1).max(24), evidence: z.string().trim().min(1).max(1200) }).strict(),
  ])).max(8).optional(),
  // Record rules read natively from literal clauses; enforced by the database guard and mirrored in the runtime.
  guards: z.array(z.discriminatedUnion("kind", [
    z.object({ id: key, kind: z.literal("check"), entity: name, left: name, operator: z.enum(["gte", "gt", "lte", "lt"]), right: z.object({ field: name.nullable(), literal: z.number().finite().nullable() }).strict(), evidence: z.string().trim().min(1).max(1200) }).strict(),
    z.object({ id: key, kind: z.literal("lock"), entity: name, when: stage, edit: z.boolean(), remove: z.boolean(), evidence: z.string().trim().min(1).max(1200) }).strict(),
    z.object({ id: key, kind: z.literal("forward"), entity: name, field: name, from: name.nullable(), to: name.nullable(), disallowed: z.array(z.object({ from: name, to: name }).strict()).max(16).optional(), evidence: z.string().trim().min(1).max(1200) }).strict(),
  ])).max(12).optional(),
}).strict();
export type BusinessContract = z.infer<typeof businessSchema>;
export type PlanningHold = { kind: "needs_input" | "unsupported" | "invalid"; questions: string[]; reasons: string[] };

/** Preserve every source paragraph/sentence, including the end; never silently truncate a prompt. */
export function sourceClauses(prompt: string): string[] {
  const clauses = prompt.split(/\n+|(?<=[.!?])\s+(?=[A-ZÀ-Ú])/u)
    // List markers ("1.", "-") are layout, not requirements: the clause is the text after them.
    .map((s) => s.trim().replace(/^(?:\d{1,3}[.)]|[-*•])\s+/u, "").trim())
    .filter((s) => s && !/^(?:\d{1,3}[.)]|[-*•])$/u.test(s) && s !== "Esclarecimentos do dono:"); // marker added by the answer flow, not owner text
  // A short heading ending in ":" only introduces the lines below it; the last clause always stays.
  return clauses.filter((s, i) => i === clauses.length - 1 || !/^[^.!?:]{1,60}:$/u.test(s));
}
/** Same text ignoring letter case and spacing: evidence copied with another capitalisation still proves it. */
const loose = (v: string) => v.toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").trim();

/** Shared coverage check: citing text never proves its execution. */
export function uncoveredSourceClauses(b: Pick<BusinessContract, "requirements">, prompt: string): string[] {
  const covered = (part: string) => b.requirements.some((r) => loose(r.evidence).includes(loose(part)));
  return sourceClauses(prompt).filter((clause) => !covered(clause) && !clause.split(/(?<=[,;:])\s+/).every(covered));
}

export function validateBusiness(b: BusinessContract, req: Requirements, screens: Array<{ id: string; entity: string | null }>, prompt: string): string[] {
  const issues: string[] = [];
  const entity = (n: string) => req.entities.find((e) => e.label === n || e.slug === n);
  const field = (r: { entity: string; field: string }) => entity(r.entity)?.fields.find((f) => f.label === r.field || f.name === r.field);
  const caps = [...b.relations, ...b.checklists, ...b.attachments, ...b.rules, ...(b.effects ?? []), ...(b.guards ?? [])];
  if (new Set(caps.map((c) => c.id)).size !== caps.length) issues.push("Capacidade repetida");
  if (new Set(b.requirements.map((r) => r.id)).size !== b.requirements.length) issues.push("Requisito repetido");
  const used = new Set(b.requirements.flatMap((r) => r.capabilities));
  for (const c of b.checklists) if (used.has(c.id)) used.add(c.parentRelation);
  for (const c of caps) if (!used.has(c.id)) issues.push("Capacidade sem requisito");
  for (const r of b.requirements) {
    if (!prompt.includes(r.evidence)) issues.push("Requisito sem evidência literal");
    if (r.status === "specified" && (r.question !== null || !r.screens.length && !r.fields.length && !r.capabilities.length)) issues.push("Requisito sem especificação");
    if (r.status !== "specified" && !r.question) issues.push("Pendência sem pergunta");
    if (r.screens.some((id) => !screens.some((s) => s.id === id)) || r.fields.some((f) => !field(f)) || r.capabilities.some((id) => !caps.some((c) => c.id === id))) issues.push("Referência de requisito inválida");
  }
  if (uncoveredSourceClauses(b, prompt).length) issues.push("Trecho do pedido sem cobertura");
  for (const r of b.relations) {
    const f = field(r.from);
    if (!f || !entity(r.to) || !["text"].includes(f.type) || entity(r.from.entity) === entity(r.to)) issues.push("Relação inválida");
  }
  if (new Set(b.relations.map((r) => `${entity(r.from.entity)?.slug}.${field(r.from)?.name}`)).size !== b.relations.length) issues.push("Vínculo de campo repetido");
  for (const c of b.checklists) {
    const rel = b.relations.find((r) => r.id === c.parentRelation);
    const checked = field({ entity: c.entity, field: c.checkedField });
    if (!entity(c.entity) || !rel || entity(rel.from.entity) !== entity(c.entity) || field({ entity: c.entity, field: c.itemField })?.type !== "text" || checked?.type !== "status" || checked.options?.length !== 2 || !checked.options.includes(c.checkedValue)) issues.push("Checklist inválido");
  }
  for (const a of b.attachments) if (!entity(a.entity)) issues.push("Anexo sem entidade");
  for (const r of b.rules) {
    const left = field({ entity: r.entity, field: r.left });
    const right = r.right.field ? field({ entity: r.entity, field: r.right.field }) : null;
    const numeric = (type: string) => ["number", "money", "calc"].includes(type);
    if (!left || (r.right.field === null) === (r.right.literal === null)) { issues.push("Regra inválida"); continue; }
    if (r.right.field && (!right || !(left.type === right.type || numeric(left.type) && numeric(right.type)))) issues.push("Operandos de regra incompatíveis");
    if (!["eq", "neq"].includes(r.operator) && !numeric(left.type) && !["date", "datetime"].includes(left.type)) issues.push("Comparação inválida");
    if (r.right.literal !== null) {
      const evidence = r.right.evidence;
      if (!evidence || !prompt.includes(evidence) || !(evidence.includes(String(r.right.literal)) || typeof r.right.literal === "number" && writtenNumbers(evidence).includes(r.right.literal))) issues.push("Limiar sem evidência literal");
      if (numeric(left.type) && typeof r.right.literal !== "number" || !numeric(left.type) && typeof r.right.literal !== "string") issues.push("Limiar incompatível");
      if (left.options && !left.options.includes(String(r.right.literal))) issues.push("Etapa de regra inexistente");
    }
  }
  return [...new Set(issues)];
}

/** Numbers as written in Brazilian prompts: "5.000" and "1.250,50" are 5000 and 1250.5. */
export function writtenNumbers(text: string): number[] {
  return [...text.matchAll(/(\d[\d.,]*\d|\d)(\s*mil\b)?/gi)].map((m) => {
    const t = m[1] ?? "";
    const n = Number(/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(t) || /,\d+$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t);
    return m[2] ? n * 1000 : n; // "3 mil" / "2,5 mil"
  }).filter((n) => Number.isFinite(n));
}

/** Unavailable capabilities remain explicit in the saved contract, but do not block the supported app. */
export function planningWarnings(semantic: { business?: BusinessContract }): string[] {
  const b = semantic.business;
  return [...new Set([
    ...(b?.requirements?.filter((r) => r.status === "unsupported").flatMap((r) => r.question ? [r.question] : []) ?? []),
    ...(b?.rules?.filter((r) => r.when === "scheduled").map((r) => `Alerta agendado não ativado: ${r.message}. O agendamento automático ainda não está disponível.`) ?? []),
  ])];
}

/** Missing input and invalid contracts still block delivery. Unsupported execution is filtered in businessBindings. */
export function planningHold(semantic: { business?: BusinessContract; questions: string[]; screens?: Array<{ composition?: unknown }> }): PlanningHold | null {
  const b = semantic.business;
  if (!b) return { kind: "invalid", questions: [], reasons: ["A leitura não comprovou cobertura do pedido."] };
  const missing = b.requirements.filter((r) => r.status === "needs_input").flatMap((r) => r.question ? [r.question] : []);
  const unavailable = new Set(b.requirements.filter((r) => r.status === "unsupported").flatMap((r) => r.question ? [r.question] : []));
  const questions = [...new Set([...semantic.questions.filter((q) => !unavailable.has(q) || missing.includes(q)), ...missing])];
  if (questions.length) return { kind: "needs_input", questions, reasons: [] };
  return null;
}