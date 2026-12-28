/** Cross-module effects read only from literal prompt clauses; an unclear clause is reported, never guessed. */
import type { Entity, Field, Requirements } from "../structure";
import { sourceClauses, type BusinessContract } from "./business-contract";
import { structurePrompt } from "./prompt-layers";

export type BusinessEffect = NonNullable<BusinessContract["effects"]>[number];
type Relation = BusinessContract["relations"][number];
type Mapping = Extract<BusinessEffect, { kind: "create" }>["set"][number];

export const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const words = (v: string) => plain(v).split(/[^a-z0-9]+/).filter(Boolean);
/** Number and gender are grammar, not meaning: "pagas"/"pago" and "Paga" are the same stage. */
export const stem = (w: string) => {
  const s = w.length > 3 ? w.replace(/(?:oes|aes)$/, "ao").replace(/([aeiou])is$/, "$1l").replace(/([rz])es$/, "$1").replace(/s$/, "") : w;
  return s.length > 3 ? s.replace(/[aeo]$/, "") : s;
};
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em", "para", "com"]);
export const core = (v: string) => words(v).filter((w) => !STOP.has(w)).map(stem);
const numeric = (f: Field) => f.type === "number" || f.type === "money";

const DECREASE = /^(?:baix(?:a|ar|am|e)|abat(?:e|er|em)|descont(?:a|ar|am)|reduz(?:ir|em)?|diminu(?:i|ir|em)|subtra(?:i|ir|em)|debit(?:a|ar|am)|retir(?:a|ar|am))$/;
const INCREASE = /^(?:aument(?:a|ar|am)|repo(?:e|r|em)|devolv(?:e|er|em)|credit(?:a|ar|am)|increment(?:a|ar|am))$/;
/** "soma do valor" is a total, not an entry: these verbs need "no/na/ao" before the field. */
const INCREASE_INTO = /^(?:som(?:a|ar|am)|adicion(?:a|ar|am)|acrescent(?:a|ar|am))$/;
const INTO = new Set(["no", "na", "ao", "nos", "nas", "aos"]);
const CREATE = /^(?:ger(?:a|ar|am)|cri(?:a|ar|am)|lanc(?:a|ar|am)|registr(?:a|ar|am)|abr(?:e|ir|em))$/;
const EVENT = new Set(["quando", "ao", "assim", "sempre", "toda", "se", "apos", "depois", "cada"]);

type Reading = { effects: BusinessEffect[]; unresolved: Array<{ clause: string; reason: string }> };

/** Deterministic reading: same prompt, same effects. Declarations ("X (a, b)") are never read as rules. */
export function nativeEffects(req: Requirements, relations: Relation[], prompt: string): Reading {
  const out: Reading = { effects: [], unresolved: [] };
  const ent = (n: string) => req.entities.find((e) => e.label === n || e.slug === n);
  const links = relations.flatMap((r) => { const s = ent(r.from.entity), p = ent(r.to); return s && p ? [{ r, s, p }] : []; });
  for (const clause of sourceClauses(structurePrompt(prompt))) {
    if (/\([^)]*[,:][^)]*\)/.test(clause) || out.effects.length >= 8) continue;
    const raw = words(clause), toks = raw.map(stem);
    /** First position where every word of the name appears inside [from, to). */
    const at = (name: string, from: number, to: number) => {
      const c = core(name);
      if (!c.length) return -1;
      const pos = c.map((w) => toks.findIndex((t, i) => i >= from && i < to && t === w));
      return pos.every((i) => i >= 0) ? Math.min(...pos) : -1;
    };
    /** The record itself, or its verb ("vender" for Vendas), before the action. */
    const names = (e: Entity, from: number, to: number) => {
      if (at(e.label, from, to) >= 0 || at(e.singular, from, to) >= 0) return true;
      const root = stem(words(e.singular).filter((w) => !STOP.has(w))[0] ?? "");
      return root.length >= 4 && raw.some((w, i) => i >= from && i < to && new RegExp(`^${root}(?:[aei]r|[eoi]u|[ai]d[oa]s?)$`).test(w));
    };
    const stage = (e: Entity, from: number, to: number) => e.fields.filter((f) => f.type === "status" && f.options?.length)
      .flatMap((f) => (f.options ?? []).filter((o) => at(o, from, to) >= 0).map((value) => ({ field: f.label, value })));
    const fail = (reason: string) => { out.unresolved.push({ clause, reason }); };
    const id = () => `fx${out.effects.length + 1}`;

    // 1) "Ao vender, baixa o estoque do produto": a child record moves a number of its parent.
    const v = raw.findIndex((w, i) => DECREASE.test(w) || INCREASE.test(w) || (INCREASE_INTO.test(w) && raw.slice(i + 1, i + 4).some((x) => INTO.has(x))));
    const targets = v < 0 ? [] : links.flatMap((l) => l.p.fields.filter((f) => numeric(f) && at(f.label, v + 1, toks.length) >= 0).map((f) => ({ ...l, f })));
    if (v >= 0 && targets.length) {
      const sources = targets.filter((t) => names(t.s, 0, v));
      const named = sources.filter((t) => names(t.p, 0, toks.length));
      const pick = sources.length === 1 ? sources[0] : named.length === 1 ? named[0] : undefined;
      if (!pick) { fail(sources.length ? "há mais de um cadastro possível para receber a alteração" : "o pedido não diz qual cadastro dispara a alteração"); continue; }
      const nums = pick.s.fields.filter(numeric);
      const cited = nums.filter((f) => at(f.label, 0, toks.length) >= 0 && f.label !== pick.f.label);
      const byName = nums.filter((f) => /^(?:quantidade|qtde?|unidades?|volume)\b/.test(plain(f.label)));
      const plainNumbers = nums.filter((f) => f.type === "number");
      const qty = cited.length === 1 ? cited[0] : byName.length === 1 ? byName[0] : plainNumbers.length === 1 ? plainNumbers[0] : undefined;
      if (!qty) { fail(`o cadastro ${pick.s.label} não tem um campo de quantidade claro`); continue; }
      if (pick.f.type === "number" && qty.type !== "number") { fail(`${qty.label} é dinheiro e ${pick.f.label} é número inteiro`); continue; }
      const stages = stage(pick.s, 0, v);
      if (stages.length > 1) { fail("o pedido cita mais de uma etapa como condição"); continue; }
      const next: BusinessEffect = { id: id(), kind: "adjust", entity: pick.s.label, relation: pick.r.id, quantity: qty.label, target: pick.f.label, direction: DECREASE.test(raw[v] ?? "") ? "decrease" : "increase", when: stages[0] ?? null, evidence: clause };
      if (out.effects.some((e) => e.kind === "adjust" && e.relation === next.relation && e.target === next.target && e.direction === next.direction && e.when?.value === next.when?.value)) continue;
      out.effects.push(next);
      continue;
    }

    // 2) "Quando a venda for paga, gera uma receita no financeiro": reaching a stage creates a record elsewhere.
    if (!raw.some((w) => EVENT.has(w))) continue;
    const verbs = raw.flatMap((w, i) => CREATE.test(w) ? [i] : []);
    for (const c of verbs) {
      const sources = req.entities.filter((e) => names(e, 0, c)).flatMap((e) => stage(e, 0, c).map((when) => ({ e, when })));
      if (!sources.length) continue;
      if (sources.length > 1) { fail("há mais de um cadastro ou etapa possível como gatilho"); break; }
      const src = sources[0];
      if (!src) break;
      const others = req.entities.filter((e) => e !== src.e);
      const mentioned = others.filter((e) => at(e.label, c + 1, toks.length) >= 0 || at(e.singular, c + 1, toks.length) >= 0);
      const byOption = others.filter((e) => stage(e, c + 1, toks.length).length > 0);
      const both = mentioned.filter((e) => byOption.includes(e));
      const target = mentioned.length === 1 ? mentioned[0] : both.length === 1 ? both[0] : !mentioned.length && byOption.length === 1 ? byOption[0] : undefined;
      if (!target) { fail("o pedido não deixa claro em qual cadastro o registro deve ser criado"); break; }
      const set: Mapping[] = [];
      let missing = "";
      for (const f of target.fields) {
        if (f.type === "calc") continue;
        const same = src.e.fields.find((s) => core(s.label).join(" ") === core(f.label).join(" ") && s.type !== "calc");
        const fits = (s: Field | undefined) => !!s && (!f.required || s.required) && (s.type === f.type || f.type === "money" && s.type === "number" || f.type === "longtext" && s.type === "text");
        const toSource = links.find((l) => l.s === target && l.p === src.e && l.r.from.field === f.label);
        const toParent = links.find((l) => l.s === target && l.r.from.field === f.label);
        const shared = toParent ? links.find((l) => l.s === src.e && l.p === toParent.p) : undefined;
        const sharedField = shared ? src.e.fields.find((s) => s.label === shared.r.from.field) : undefined;
        const money = src.e.fields.filter((s) => s.type === "money");
        if (toSource) set.push({ field: f.label, from: "record", value: null });
        else if (toParent) { if (sharedField && (!f.required || sharedField.required)) set.push({ field: f.label, from: "field", value: sharedField.label }); else if (f.required) missing = f.label; }
        else if (f.type === "status") { const o = (f.options ?? []).filter((x) => at(x, c + 1, toks.length) >= 0); if (o.length === 1 && o[0]) set.push({ field: f.label, from: "literal", value: o[0] }); else if (f.required) missing = f.label; }
        else if (f.type === "date") set.push({ field: f.label, from: "today", value: null });
        else if (f.type === "datetime") set.push({ field: f.label, from: "now", value: null });
        else if (fits(same) && same) set.push({ field: f.label, from: "field", value: same.label });
        else if (f.type === "money" && money.length === 1 && fits(money[0]) && money[0]) set.push({ field: f.label, from: "field", value: money[0].label });
        else if ((f.type === "text" || f.type === "longtext") && /^(?:descri|titulo|historico|observa)/.test(plain(f.label))) set.push({ field: f.label, from: "literal", value: `${src.e.singular} ${src.when.value}`.slice(0, 80) });
        else if (f.required) missing = f.label;
        if (missing) break;
      }
      if (missing) { fail(`não há de onde preencher o campo obrigatório ${missing} de ${target.label}`); break; }
      if (!set.length) { fail(`nenhum campo de ${target.label} pode ser preenchido`); break; }
      out.effects.push({ id: id(), kind: "create", entity: src.e.label, when: src.when, target: target.label, set: set.slice(0, 24), evidence: clause });
      break;
    }
  }
  // No chains: a record changed by an automation never fires another one.
  const sourceOf = (e: BusinessEffect) => ent(e.entity)?.slug;
  const targetOf = (e: BusinessEffect) => e.kind === "create" ? ent(e.target)?.slug : ent(relations.find((r) => r.id === e.relation)?.to ?? "")?.slug;
  const kept: BusinessEffect[] = [];
  for (const e of out.effects) {
    const all = [...kept, e];
    if (all.some((a) => all.some((b) => targetOf(a) === sourceOf(b)))) out.unresolved.push({ clause: e.evidence, reason: "automações em cadeia entre cadastros ainda não são executadas" });
    else kept.push(e);
  }
  out.effects = kept.map((e, i) => ({ ...e, id: `fx${i + 1}` }));
  return out;
}

/** Checked again for every contract, whoever wrote it. */
export function validateEffects(b: BusinessContract, req: Requirements, prompt: string): string[] {
  const issues: string[] = [];
  const ent = (n: string) => req.entities.find((e) => e.label === n || e.slug === n);
  const fld = (e: Entity | undefined, n: string) => e?.fields.find((f) => f.label === n || f.name === n);
  const stageOk = (e: Entity | undefined, w: { field: string; value: string }) => { const f = fld(e, w.field); return f?.type === "status" && !!f.options?.includes(w.value); };
  const effects = b.effects ?? [];
  const sources = new Set(effects.map((e) => ent(e.entity)?.slug));
  for (const e of effects) {
    const s = ent(e.entity);
    if (!s || !prompt.includes(e.evidence)) { issues.push("Automação sem evidência literal"); continue; }
    if (e.kind === "adjust") {
      const r = b.relations.find((x) => x.id === e.relation), p = r ? ent(r.to) : undefined, q = fld(s, e.quantity), t = fld(p, e.target);
      if (!r || ent(r.from.entity) !== s || !p || !q || !t || !numeric(q) || !numeric(t) || t.type === "number" && q.type !== "number" || e.when && !stageOk(s, e.when)) issues.push("Automação inválida");
      if (p && sources.has(p.slug)) issues.push("Automação encadeada");
      continue;
    }
    const t = ent(e.target);
    if (!t || t === s || !stageOk(s, e.when) || new Set(e.set.map((m) => fld(t, m.field)?.name)).size !== e.set.length) { issues.push("Automação inválida"); continue; }
    if (sources.has(t.slug)) issues.push("Automação encadeada");
    for (const m of e.set) {
      const f = fld(t, m.field), from = m.from === "field" && m.value ? fld(s, m.value) : undefined;
      const link = b.relations.find((x) => ent(x.from.entity) === t && fld(t, x.from.field) === f);
      const ok = !f || f.type === "calc" ? false
        : m.from === "record" ? !!link && ent(link.to) === s
        : m.from === "today" ? f.type === "date" : m.from === "now" ? f.type === "datetime"
        : m.from === "literal" ? !!m.value && !link && (f.type === "status" ? !!f.options?.includes(m.value) : f.type === "text" || f.type === "longtext")
        : !!from && from.type !== "calc" && (!f.required || from.required) && (from.type === f.type || f.type === "money" && from.type === "number" || f.type === "longtext" && from.type === "text");
      if (!ok) issues.push("Preenchimento de automação inválido");
    }
    if (t.fields.some((f) => f.required && f.type !== "calc" && !e.set.some((m) => fld(t, m.field) === f))) issues.push("Automação deixaria campo obrigatório vazio");
  }
  return issues;
}

/** Plain sentences for the private screen of the record that fires each automation. */
export function effectNotes(b: BusinessContract | undefined, req: Requirements): Record<string, string[]> {
  const notes: Record<string, string[]> = {};
  const ent = (n: string) => req.entities.find((e) => e.label === n || e.slug === n);
  for (const e of b?.effects ?? []) {
    const s = ent(e.entity);
    if (!s) continue;
    const parent = e.kind === "adjust" ? ent(b?.relations.find((r) => r.id === e.relation)?.to ?? "") : ent(e.target);
    if (!parent) continue;
    const when = e.when ? `quando ${e.when.field} for "${e.when.value}"` : "ao salvar";
    (notes[s.slug] ??= []).push(e.kind === "adjust"
      ? `${when}, ${e.direction === "decrease" ? "desconta" : "soma"} ${e.quantity} em ${e.target} de ${parent.label}`
      : `${when}, cria um registro em ${parent.label}`);
  }
  return notes;
}

/** Adds the natively read effects to a business contract and cites them in the requirement that states them. */
export function withEffects(b: BusinessContract, req: Requirements, prompt: string): BusinessContract {
  const read = nativeEffects(req, b.relations, prompt);
  if (!read.effects.length && !read.unresolved.length) return b;
  const requirements = b.requirements.map((r) => ({ ...r, capabilities: [...r.capabilities] }));
  const effects: BusinessEffect[] = [];
  for (const e of read.effects) {
    const home = requirements.find((r) => r.evidence.includes(e.evidence) && r.capabilities.length < 16 && (r.status === "specified" || r.evidence.trim() === e.evidence));
    if (!home) continue;
    if (home.status !== "specified") { home.status = "specified"; home.question = null; }
    home.capabilities.push(e.id);
    effects.push(e);
  }
  for (const u of read.unresolved) {
    const home = requirements.find((r) => r.evidence.trim() === u.clause && r.status === "specified" && !effects.some((e) => r.capabilities.includes(e.id)));
    if (home) Object.assign(home, { status: "unsupported", screens: [], fields: [], capabilities: [], question: `Automação não ativada (${u.reason}): "${u.clause.slice(0, 400)}"` });
  }
  return { ...b, requirements, ...(effects.length ? { effects } : {}) };
}
