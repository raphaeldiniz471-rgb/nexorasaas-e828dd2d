/** Chat edits over a saved composition (pure, no AI): the new piece copies the project's own card, never a stock look. */
import type { UniversalIR } from "../ir/schema";
import { validateSynthesis, type FreeBinding, type UniversalSynthesis } from "./synthesis";

export type SynthesisEdit = { synthesis: UniversalSynthesis; changes: string[]; missing: string[]; rest: string };
type Screen = UniversalSynthesis["screens"][number];
type Node = Screen["nodes"][number];
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const unquote = (s: string) => s.trim().replace(/^["“'«]+|["”'».!]+$/g, "").trim();
const CONTROLS = ["search", "period", "export"];
const REMOVE = /^(?:por favor,?\s+)?(?:remov\w*|exclu\w*|tir\w*|apag\w*|delet\w*)\s+(?:[oa]s?\s+)?(?:gr[aá]ficos?|indicador(?:es)?|m[eé]tricas?|cart(?:[aã]o|[oõ]es)|quadros?)\s+(?:d[eoa]s?\s+)?(.+?)(?:\s+d[oa]\s+(?:painel|dashboard))?$/i;
const ADD = /^(?:por favor,?\s+)?(?:adicion\w*|inclu\w*|cri[ea]\w*|coloqu\w*|acrescent\w*|mostr\w*)\s+(?:(?:um|uma|o|a)\s+)?(?:novo\s+|nova\s+)?(?:(?:gr[aá]fico|cart[aã]o|quadro)\s+(?:de\s+|em\s+)?)?(funil|rosca|pizza|barras?|linhas?|[aá]rea|indicador|m[eé]trica|total|soma|contagem|quantidade)\b(.*)$/i;
const STAGE = /status|etapa|fase|andamento|situa[cç][aã]o/i;

function parentOf(sc: Screen, id: string): Node | undefined { return sc.nodes.find(n => n.children.includes(id)); }
function subtree(sc: Screen, id: string): Node[] {
  const out: Node[] = [], queue = [id], seen = new Set<string>();
  while (queue.length) { const next = queue.shift()!; if (seen.has(next)) continue; seen.add(next); const n = sc.nodes.find(x => x.id === next); if (n) { out.push(n); queue.push(...n.children); } }
  return out;
}
/** The card is the widest wrapper that still holds only this one piece (no title of the screen, no native block). */
function cardOf(sc: Screen, nodeId: string): string {
  let card = nodeId;
  for (;;) {
    const p = parentOf(sc, card); if (!p || p.id === sc.root) return card;
    const inside = subtree(sc, p.id);
    if (inside.filter(n => n.binding).length !== 1 || inside.some(n => n.block || n.tag === "h1")) return card;
    card = p.id;
  }
}

function removePiece(s: UniversalSynthesis, name: string): string | null {
  const target = flat(unquote(name)); if (!target) return null;
  const exact = s.bindings.filter(b => flat(b.label) === target), hits = exact.length ? exact : s.bindings.filter(b => flat(b.label).includes(target));
  if (hits.length !== 1) return null;
  const b = hits[0]!;
  for (const sc of s.screens) {
    const holder = sc.nodes.find(n => n.binding === b.id); if (!holder) continue;
    const gone = new Set(subtree(sc, cardOf(sc, holder.id)).map(n => n.id));
    sc.nodes = sc.nodes.filter(n => !gone.has(n.id));
    for (const n of sc.nodes) n.children = n.children.filter(id => !gone.has(id));
  }
  s.bindings = s.bindings.filter(x => x.id !== b.id);
  return b.label;
}

function addPiece(s: UniversalSynthesis, ir: UniversalIR, word: string, tail: string): { label: string } | { error: string } | null {
  const text = ` ${flat(tail)} `, has = (label: string) => { const f = flat(label); return f.length > 1 && (text.includes(` ${f} `) || text.includes(` ${f.replace(/s$/, "")} `)); };
  const entity = [...ir.entities].sort((a, b) => b.label.length - a.label.length).find(e => has(e.label) || has(e.singular ?? e.label));
  if (!entity) return null; // not about a real cadastro: other chat grammars may still understand it
  const named = [...entity.fields].sort((a, b) => b.label.length - a.label.length).filter(f => has(f.label));
  const w = flat(word), kind: FreeBinding["kind"] = w === "funil" ? "funnel" : w === "rosca" || w === "pizza" ? "donut" : w.startsWith("barra") ? "bars" : w.startsWith("linha") ? "line" : w === "area" ? "area" : "metric";
  const numeric = named.find(f => f.type === "money" || f.type === "number") ?? null;
  const query = { entity: entity.slug, op: numeric ? "sum" as const : "count" as const, field: numeric?.name ?? null, dateField: null as string | null, filter: null, weight: 1 as const };
  let group: string | null = null, label = numeric ? `${numeric.label} · ${entity.label}` : entity.label;
  if (["funnel", "donut", "bars"].includes(kind)) {
    const options = entity.fields.filter(f => f.options?.length), wanted = named.find(f => f.options?.length) ?? (kind === "funnel" ? options.find(f => STAGE.test(f.label)) : options.length === 1 ? options[0] : undefined);
    const wrong = named.find(f => !f.options?.length && f.type !== "money" && f.type !== "number");
    if (wrong && !named.some(f => f.options?.length)) return { error: `o campo ${wrong.label} não tem opções para agrupar ${entity.label}` };
    if (!wanted) return { error: `diga por qual campo de opções agrupar ${entity.label} (${options.map(f => f.label).join(", ") || "este cadastro não tem campo de opções"})` };
    if (kind === "funnel" && !STAGE.test(wanted.label)) return { error: `funil precisa de um campo de etapas em ${entity.label}` };
    if (kind === "funnel") { query.op = "count"; query.field = null; }
    group = wanted.name; label = `${entity.label} por ${wanted.label}`;
  }
  if (kind === "line" || kind === "area") {
    const dates = entity.fields.filter(f => f.type === "date"), date = named.find(f => f.type === "date") ?? (dates.length === 1 ? dates[0] : undefined);
    if (!date) return { error: `gráfico no tempo precisa de um campo de data em ${entity.label}${dates.length > 1 ? ` (${dates.map(f => f.label).join(", ")})` : ""}` };
    query.dateField = date.name; label = `${label} por ${date.label}`;
  }
  const format: FreeBinding["format"] = numeric?.type === "money" && query.op === "sum" ? "money" : "number";
  if (s.bindings.some(b => flat(b.label) === flat(label))) return { error: `já existe "${label}" no painel` };
  const taken = new Set([...s.bindings.map(b => b.id), ...s.screens.flatMap(sc => sc.nodes.map(n => n.id))]);
  let i = 1; while (taken.has(`chat_${kind}_${i}`)) i++;
  const id = `chat_${kind}_${i}`;
  const screen = s.screens.find(sc => { const b = ir.screens.find(t => t.id === sc.id)?.blocks; return !!b?.includes("dashboard") && !b.includes("records"); });
  if (!screen) return { error: "este sistema não tem painel composto para receber a peça" };
  const visual = (k: string) => k !== "metric" && !CONTROLS.includes(k), sameClass = (b: FreeBinding) => (kind === "metric" ? b.kind === "metric" : visual(b.kind));
  const model = s.bindings.find(b => b.kind === kind && screen.nodes.some(n => n.binding === b.id)) ?? s.bindings.find(b => sameClass(b) && screen.nodes.some(n => n.binding === b.id)) ?? s.bindings.find(b => !CONTROLS.includes(b.kind) && screen.nodes.some(n => n.binding === b.id));
  const holder = model ? screen.nodes.find(n => n.binding === model.id) : undefined;
  if (holder) {
    const cardId = cardOf(screen, holder.id), copy = subtree(screen, cardId), rename = new Map(copy.map((n, k) => [n.id, k === 0 ? id : `${id}_${k}`]));
    let titled = false; const dropped = new Set<string>();
    const fresh = copy.map(n => {
      const c: Node = { ...n, id: rename.get(n.id)!, styles: n.styles.map(x => ({ ...x })), mobile: n.mobile.map(x => ({ ...x })), children: n.children.map(x => rename.get(x)!), binding: n.binding ? id + "_b" : null };
      // Only the title is carried over; other sentences described the copied piece, not this one.
      if (c.text) { if (!titled) { c.text = label; titled = true; } else if (!c.children.length) dropped.add(c.id); else c.text = null; }
      return c;
    }).filter(n => !dropped.has(n.id));
    for (const n of fresh) n.children = n.children.filter(x => !dropped.has(x));
    const parent = parentOf(screen, cardId) ?? screen.nodes.find(n => n.id === screen.root)!;
    parent.children.splice(parent.children.indexOf(cardId) + 1, 0, id);
    screen.nodes.push(...fresh);
  } else {
    screen.nodes.find(n => n.id === screen.root)!.children.push(id);
    screen.nodes.push({ id, tag: "div", text: null, styles: [], mobile: [], children: [], binding: id + "_b", block: null, target: null });
  }
  s.bindings.push({ id: id + "_b", kind, label, format, queries: [query], denominator: null, group, icon: null });
  return { label };
}

/** Sentences it understands are consumed; everything else is returned in `rest` for the structural editor. */
export function editSynthesis(current: UniversalSynthesis, ir: UniversalIR, prompt: string): SynthesisEdit {
  const out: SynthesisEdit = { synthesis: current, changes: [], missing: [], rest: prompt };
  let next: UniversalSynthesis = JSON.parse(JSON.stringify(current));
  const rest: string[] = [];
  for (const sentence of prompt.split(/\n|;|(?<=[^\d\s])\.\s+/).map(x => x.trim().replace(/\.$/, "")).filter(Boolean)) {
    const before = JSON.stringify(next), remove = REMOVE.exec(sentence), add = remove ? null : ADD.exec(sentence);
    let change: string | null = null, problem: string | null = null;
    if (remove) { const label = removePiece(next, remove[1] ?? ""); if (label) change = `"${label}" removido do painel.`; }
    else if (add) { const r = addPiece(next, ir, add[1] ?? "", add[2] ?? ""); if (r && "label" in r) change = `"${r.label}" adicionado ao painel.`; else if (r) problem = r.error; }
    if (!change && !problem) { rest.push(sentence); continue; }
    if (change) {
      // This editor changes pieces only; the unchanged frame is revalidated by the SaaS compiler.
      const { shell, ...pieces } = next;
      const checked = validateSynthesis(pieces, ir);
      if (checked.ok) { next = { ...checked.synthesis, ...(shell ? { shell } : {}) }; out.changes.push(change); continue; }
      problem = remove ? "o painel precisa manter ao menos um indicador e as peças ligadas a ele" : "a nova peça não passou na conferência do painel";
    }
    next = JSON.parse(before); out.missing.push(`não alterei o painel: ${problem}`);
  }
  return { synthesis: out.changes.length ? next : current, changes: out.changes, missing: out.missing, rest: rest.join("\n") };
}
