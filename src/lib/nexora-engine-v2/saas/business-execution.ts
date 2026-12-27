/** Canonical, resolved business bindings shared by compiler, database installer and runtime. */
import type { Requirements } from "../structure";
import type { BusinessContract } from "./business-contract";

export function businessBindings(b: BusinessContract | undefined, req: Requirements) {
  const entity = (name: string) => {
    const e = req.entities.find((e) => e.slug === name || e.label === name);
    if (!e) throw new Error("Entidade de negócio ausente");
    return e;
  };
  const field = (name: string, label: string) => {
    const f = entity(name).fields.find((f) => f.name === label || f.label === label);
    if (!f) throw new Error("Campo de negócio ausente");
    return f;
  };
  const relations = (b?.relations ?? []).map((r) => ({ id: r.id, from: entity(r.from.entity).slug, field: field(r.from.entity, r.from.field).name, to: entity(r.to).slug }));
  return {
    relations,
    checklists: (b?.checklists ?? []).map((c) => {
      const r = relations.find((r) => r.id === c.parentRelation);
      if (!r) throw new Error("Vínculo de checklist ausente");
      const f = field(c.entity, c.checkedField), unchecked = f.options?.filter((v) => v !== c.checkedValue);
      if (unchecked?.length !== 1) throw new Error("Checklist precisa de duas opções explícitas");
      return { id: c.id, entity: entity(c.entity).slug, parent: r.to, parentField: r.field, item: field(c.entity, c.itemField).name, checked: f.name, value: c.checkedValue, unchecked: unchecked[0] };
    }),
    attachments: (b?.attachments ?? []).map((a) => ({ id: a.id, entity: entity(a.entity).slug, label: a.label, media: a.media })),
    effects: (b?.effects ?? []).map((x) => {
      const when = x.when ? { field: field(x.entity, x.when.field).name, value: x.when.value } : null;
      if (x.kind === "create") return { id: x.id, kind: x.kind, entity: entity(x.entity).slug, to: entity(x.target).slug, when, set: x.set.map((m) => ({ field: field(x.target, m.field).name, from: m.from, value: m.from === "field" && m.value ? field(x.entity, m.value).name : m.value })) };
      const r = relations.find((r) => r.id === x.relation);
      if (!r) throw new Error("Vínculo de automação ausente");
      return { id: x.id, kind: x.kind, entity: entity(x.entity).slug, to: r.to, when, field: r.field, quantity: field(x.entity, x.quantity).name, target: field(r.to, x.target).name, sign: x.direction === "decrease" ? -1 : 1 };
    }),
    guards: (b?.guards ?? []).map((g) => {
      const slug = entity(g.entity).slug;
      if (g.kind === "lock") return { id: g.id, kind: g.kind, entity: slug, field: field(g.entity, g.when.field).name, value: g.when.value, edit: g.edit, remove: g.remove, message: `Registro em "${g.when.value}" não aceita mais ${g.edit && g.remove ? "alteração nem exclusão" : g.edit ? "alteração" : "exclusão"}.` };
      if (g.kind === "forward") { const f = field(g.entity, g.field); return { id: g.id, kind: g.kind, entity: slug, field: f.name, options: f.options ?? [], from: g.from, to: g.to, disallowed: g.disallowed ?? [], message: `${f.label} não pode voltar${g.from ? ` de "${g.from}"` : ""}${g.to ? ` para "${g.to}"` : " para uma etapa anterior"}.` }; }
      const l = field(g.entity, g.left), r = g.right.field ? field(g.entity, g.right.field) : null, date = l.type === "date" || l.type === "datetime";
      const text = { lte: ["não pode ser maior que", "não pode ser depois de"], lt: ["deve ser menor que", "deve ser antes de"], gte: ["não pode ser menor que", "não pode ser antes de"], gt: ["deve ser maior que", "deve ser depois de"] }[g.operator][date ? 1 : 0];
      return { id: g.id, kind: g.kind, entity: slug, left: l.name, right: r ? r.name : null, literal: g.right.literal, date, operator: g.operator, message: `${l.label} ${text} ${r ? r.label : String(g.right.literal).replace(".", ",")}.` };
    }),
    rules: (b?.rules ?? []).filter((r) => r.when === "record_change" && !b?.requirements.some((q) => q.status === "unsupported" && q.capabilities.includes(r.id))).map((r) => ({ id: r.id, entity: entity(r.entity).slug, when: r.when, left: field(r.entity, r.left).name, type: field(r.entity, r.left).type, operator: r.operator, field: r.right.field ? field(r.entity, r.right.field).name : null, literal: r.right.literal, message: r.message })),
  };
}
export type BusinessBindings = ReturnType<typeof businessBindings>;

/** Null is unknown, never zero; only declared typed comparisons may produce an alert. */
export function ruleMatches(rule: BusinessBindings["rules"][number], row: Record<string, unknown>): boolean {
  if (rule.when !== "record_change") return false;
  let left = row[rule.left], right = rule.field ? row[rule.field] : rule.literal;
  if (left === null || left === undefined || left === "" || right === null || right === undefined || right === "") return false;
  if (["number", "money", "calc"].includes(rule.type)) {
    left = Number(left); right = Number(right);
    if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
  } else if (["date", "datetime"].includes(rule.type)) {
    left = Date.parse(String(left)); right = Date.parse(String(right));
    if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
  } else { left = String(left); right = String(right); }
  if (typeof left !== typeof right) return false;
  const a = left as number, b = right as number;
  return rule.operator === "eq" ? left === right : rule.operator === "neq" ? left !== right : rule.operator === "gte" ? a >= b : rule.operator === "gt" ? a > b : rule.operator === "lte" ? a <= b : a < b;
}
/** True when saving (or deleting) would break a record rule; empty operands are unknown, never a violation. Self-contained: embedded in the browser runtime. */
export function guardViolation(g: BusinessBindings["guards"][number], op: "put" | "del", next: Record<string, unknown> | null, prev: Record<string, unknown> | null): boolean {
  if (g.kind === "lock") {
    const changed = next && prev && [...new Set([...Object.keys(next), ...Object.keys(prev)])].some(k => next[k] !== prev[k]);
    return !!prev && String(prev[g.field] == null ? "" : prev[g.field]) === g.value && (op === "del" ? g.remove : g.edit && !!changed);
  }
  if (op === "del" || !next) return false;
  if (g.kind === "forward") {
    if (!prev) return false;
    const a = g.options.indexOf(String(prev[g.field])), b = g.options.indexOf(String(next[g.field]));
    return a >= 0 && b >= 0 && ((g.disallowed ?? []).some(pair => pair.from === g.options[a] && pair.to === g.options[b]) || (b < a && (g.from === null || g.options[a] === g.from) && (g.to === null || g.options[b] === g.to)));
  }
  const lv = next[g.left], rv = g.right === null ? g.literal : next[g.right];
  if (lv == null || lv === "" || rv == null || rv === "") return false;
  const l = g.date ? Date.parse(String(lv)) : Number(lv), r = g.date ? Date.parse(String(rv)) : Number(rv);
  if (!Number.isFinite(l) || !Number.isFinite(r)) return false;
  return !(g.operator === "gte" ? l >= r : g.operator === "gt" ? l > r : g.operator === "lte" ? l <= r : l < r);
}
