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