/** Record rules (limits between fields, locked and one-way stages) read only from literal prompt clauses; an unclear clause is reported, never guessed. */
import type { Entity, Field, Requirements } from "../structure";
import { sourceClauses, writtenNumbers, type BusinessContract } from "./business-contract";
import { core, plain, stem, words } from "./business-effects";
import { businessBindings } from "./business-execution";
import { structurePrompt } from "./prompt-layers";

export type BusinessGuard = NonNullable<BusinessContract["guards"]>[number];
type DraftGuard = BusinessGuard extends infer G ? G extends BusinessGuard ? Omit<G, "id" | "evidence"> : never : never;
type Op = "gte" | "gt" | "lte" | "lt";
type Reading = { guards: BusinessGuard[]; unresolved: Array<{ clause: string; reason: string }> };

const numeric = (f: Field) => f.type === "number" || f.type === "money";
const dated = (f: Field) => f.type === "date" || f.type === "datetime";
const flow = (f: Field) => f.type === "status" && (f.options?.length ?? 0) >= 2;
const COMPARE = new Map<string, Op>([...["maior", "maiores", "superior", "superiores", "acima", "posterior", "posteriores", "depois", "ultrapassar", "exceder", "superar", "positivo", "positiva", "positivos", "positivas"].map((w) => [w, "gt"] as [string, Op]),
  ...["menor", "menores", "inferior", "inferiores", "abaixo", "anterior", "anteriores", "antes", "negativo", "negativa", "negativos", "negativas"].map((w) => [w, "lt"] as [string, Op])]);
const NOT: Record<Op, Op> = { gt: "lte", gte: "lt", lt: "gte", lte: "gt" };
/** Only linking words may sit between the obligation and the comparison: "deve aparecer antes" is layout, not a rule. */
const LINK = new Set(["ser", "estar", "ficar", "sempre", "nunca", "que", "de", "mais", "pode", "podem", "deve", "devem", "tem"]);

/** Deterministic reading: same prompt, same rules. Declarations ("X (a, b)") are never read as rules. */
export function nativeGuards(req: Requirements, prompt: string): Reading {
  const out: Reading = { guards: [], unresolved: [] };
  const seen = new Set<string>();
  for (const clause of sourceClauses(structurePrompt(prompt))) {
    if (/\([^)]*[,:][^)]*\)/.test(clause) || out.guards.length >= 12) continue;
    const p = plain(clause), raw = words(clause), toks = raw.map(stem);
    const within = (name: string, from = 0, to = toks.length) => { const c = core(name); return c.length > 0 && c.every((w) => toks.some((t, i) => i >= from && i < to && t === w)); };
    const named = (e: Entity) => within(e.label) || within(e.singular);
    const fail = (reason: string) => { out.unresolved.push({ clause, reason }); };
    const add = (g: DraftGuard) => {
      const sig = JSON.stringify(g);
      if (seen.has(sig)) return;
      seen.add(sig);
      out.guards.push({ ...g, id: `gd${out.guards.length + 1}`, evidence: clause } as BusinessGuard);
    };
    const neg = /\bnao (?:pode|podem|podera|poderao|deve|devem|permite|aceita)\b/.test(p);

    // 1) "Não pode voltar de etapa": the stage field only moves forward.
    if (neg && /\b(?:voltar|retroceder|regredir|retornar)\b/.test(p)) {
      const flows = req.entities.filter((e) => e.fields.some(flow));
      const cites = (e: Entity) => e.fields.filter(flow).some((f) => within(f.label) || (f.options ?? []).some((o) => within(o)));
      let es = flows.filter(named);
      if (!es.length) es = flows.filter(cites);
      if (!es.length && flows.length === 1 && /\b(?:etapa|status|fase|situacao|andamento)s?\b/.test(p)) es = flows;
      const e = es[0];
      if (es.length !== 1 || !e) { if (flows.length) fail("o pedido não deixa claro de qual cadastro é a etapa"); continue; }
      const fs = e.fields.filter(flow);
      const f = fs.find((x) => within(x.label)) ?? fs.find((x) => (x.options ?? []).some((o) => within(o))) ?? fs.find((x) => /status|etapa|situa|fase|andamento/.test(plain(x.label))) ?? fs[0];
      if (!f) continue;
      const options = f.options ?? [], cited = options.filter((o) => within(o));
      if (cited.length > 2) { fail("o pedido cita mais de duas etapas na mesma regra"); continue; }
      const aimed = (o: string) => { const i = toks.indexOf(core(o)[0] ?? ""); return i > 0 && ["para", "pra", "ao", "a"].includes(raw[i - 1] ?? ""); };
      const to = cited.find(aimed) ?? null;
      const from = cited.find((o) => !aimed(o)) ?? null;
      if (cited.length === 2 && (!to || !from || options.indexOf(to) >= options.indexOf(from))) { fail("as etapas citadas não descrevem um retorno na ordem declarada"); continue; }
      add({ kind: "forward", entity: e.label, field: f.label, from, to });
      continue;
    }

    // 2) "Depois de pago não pode ser alterado": reaching a stage locks the record.
    const edit = /\b(?:alterad|editad|modificad)[oa]s?\b|\b(?:alteracao|edicao)\b/.test(p), remove = /\b(?:excluid|apagad|removid|deletad)[oa]s?\b|\bexclusao\b/.test(p);
    if (neg && (edit || remove)) {
      let cands = req.entities.flatMap((e) => e.fields.filter(flow).flatMap((f) => (f.options ?? []).filter((o) => within(o)).map((value) => ({ e, f, value }))));
      const own = cands.filter((c) => named(c.e));
      if (cands.length > 1 && own.length) cands = own;
      const c = cands[0];
      if (cands.length !== 1 || !c) { fail(cands.length ? "o pedido cita mais de uma etapa como trava" : "o pedido não diz a partir de qual etapa o registro fica travado"); continue; }
      add({ kind: "lock", entity: c.e.label, when: { field: c.f.label, value: c.value }, edit, remove });
      continue;
    }

    // 3) "Desconto não pode ser maior que o valor": a limit between two fields or against a written number.
    const modal = raw.findIndex((w, i) => w === "nao" && /^(?:pode|podem|deve|devem)$/.test(raw[i + 1] ?? ""));
    const start = modal >= 0 ? modal : raw.findIndex((w, i) => /^(?:deve|devem|precisa|precisam)$/.test(w) || w === "tem" && /^(?:que|de)$/.test(raw[i + 1] ?? ""));
    if (start < 0) continue;
    const c = raw.findIndex((w, i) => i > start && COMPARE.has(w));
    const base = COMPARE.get(raw[c] ?? "");
    if (c < 0 || !base || raw.slice(start + 1, c).some((w) => !LINK.has(w))) continue;
    const orEqual = raw[c + 1] === "ou" && /^igua(?:l|is)$/.test(raw[c + 2] ?? "");
    const wide: Op = orEqual ? (base === "gt" ? "gte" : "lte") : base;
    const operator = modal >= 0 ? NOT[wide] : wide;
    const sign = /^(?:negativ|positiv)/.test(raw[c] ?? "");
    const pick = (e: Entity, from: number, to: number, skip?: Field) => {
      const m = e.fields.filter((f) => f !== skip && (numeric(f) || dated(f)) && within(f.label, from, to)).sort((a, b) => core(b.label).length - core(a.label).length);
      const [a, b] = m;
      return !a ? undefined : b && core(a.label).length === core(b.label).length ? null : a;
    };
    let cands = req.entities.flatMap((e) => { const l = pick(e, 0, c); return l ? [{ e, l, r: sign ? undefined : pick(e, c + 1, toks.length, l) }] : []; });
    if (!cands.length) { if (req.entities.some((e) => pick(e, 0, c) === null)) fail("o pedido cita mais de um campo possível antes da comparação"); continue; }
    const own = cands.filter((x) => named(x.e)), paired = (own.length ? own : cands).filter((x) => x.r);
    cands = paired.length ? paired : own.length ? own : cands;
    const hit = cands[0];
    if (cands.length !== 1 || !hit) { fail("há mais de um cadastro com esse campo"); continue; }
    if (hit.r === null) { fail("o pedido cita mais de um campo possível depois da comparação"); continue; }
    if (hit.r) {
      if (dated(hit.l) !== dated(hit.r)) { fail(`${hit.l.label} e ${hit.r.label} não são do mesmo tipo`); continue; }
      add({ kind: "check", entity: hit.e.label, left: hit.l.label, operator, right: { field: hit.r.label, literal: null } });
      continue;
    }
    const tail = p.slice(p.indexOf(raw[c] ?? "") + (raw[c] ?? "").length);
    const literal = sign || /\bzero\b/.test(tail) ? 0 : writtenNumbers(tail)[0];
    if (literal === undefined || dated(hit.l)) { fail(`o pedido não diz com o que comparar ${hit.l.label}`); continue; }
    add({ kind: "check", entity: hit.e.label, left: hit.l.label, operator, right: { field: null, literal } });
  }
  return out;
}

/** Checked again for every contract, whoever wrote it. */
export function validateGuards(b: BusinessContract, req: Requirements, prompt: string): string[] {
  const issues: string[] = [];
  const ent = (n: string) => req.entities.find((e) => e.label === n || e.slug === n);
  const fld = (e: Entity | undefined, n: string) => e?.fields.find((f) => f.label === n || f.name === n);
  for (const g of b.guards ?? []) {
    const e = ent(g.entity);
    if (!e || !prompt.includes(g.evidence)) { issues.push("Regra de registro sem evidência literal"); continue; }
    if (g.kind === "check" && g.right.literal !== null && !writtenNumbers(g.evidence).includes(g.right.literal) && !(g.right.literal === 0 && /zero|negativ|positiv/.test(plain(g.evidence)))) issues.push("Limiar sem evidência literal");
    if (g.kind === "lock") {
      const f = fld(e, g.when.field);
      if (!f || !flow(f) || !f.options?.includes(g.when.value) || !g.edit && !g.remove) issues.push("Trava de etapa inválida");
    } else if (g.kind === "forward") {
      const f = fld(e, g.field), o = f?.options ?? [];
      if (!f || !flow(f) || g.from !== null && !o.includes(g.from) || g.to !== null && !o.includes(g.to) || g.from !== null && g.to !== null && o.indexOf(g.to) >= o.indexOf(g.from)) issues.push("Ordem de etapas inválida");
    } else {
      const l = fld(e, g.left), r = g.right.field ? fld(e, g.right.field) : undefined;
      if (!l || !(numeric(l) || dated(l)) || (g.right.field === null) === (g.right.literal === null) || g.right.field !== null && (!r || r === l || dated(r) !== dated(l) || !(numeric(r) || dated(r))) || g.right.literal !== null && !numeric(l)) issues.push("Limite entre campos inválido");
    }
  }
  return issues;
}

/** Plain sentences for the private screen of the record each rule protects. */
export function guardNotes(b: BusinessContract | undefined, req: Requirements): Record<string, string[]> {
  const notes: Record<string, string[]> = {};
  try { for (const g of businessBindings(b, req).guards) (notes[g.entity] ??= []).push(g.message.replace(/\.$/, "")); } catch { return {}; }
  return notes;
}

/** Adds the natively read rules to a business contract and cites them in the requirement that states them. */
export function withGuards(b: BusinessContract, req: Requirements, prompt: string): BusinessContract {
  const read = nativeGuards(req, prompt);
  if (!read.guards.length && !read.unresolved.length) return b;
  const requirements = b.requirements.map((r) => ({ ...r, capabilities: [...r.capabilities] }));
  const guards: BusinessGuard[] = [];
  for (const g of read.guards) {
    const home = requirements.find((r) => r.evidence.includes(g.evidence) && r.capabilities.length < 16 && (r.status === "specified" || r.evidence.trim() === g.evidence));
    if (!home) continue;
    if (home.status !== "specified") { home.status = "specified"; home.question = null; }
    home.capabilities.push(g.id);
    guards.push(g);
  }
  // Reported next to the original requirement: its screens, fields and links stay as they were.
  for (const u of read.unresolved) if (requirements.length < 48 && prompt.includes(u.clause)) requirements.push({ id: `g${requirements.length + 1}`, evidence: u.clause, status: "unsupported", screens: [], fields: [], capabilities: [], question: `Regra não ativada (${u.reason}): "${u.clause.slice(0, 400)}"` });
  return { ...b, requirements, ...(guards.length ? { guards } : {}) };
}
