/** Native screen reading: owner-declared names win; without a list, zones come only from the entity's own fields. No AI, no invented records. */
import type { Entity, Field, Requirements } from "../structure";
import { declaredScreens, plain, systemScreenKind } from "./prompt-rules";
import { inferAnatomy } from "./composition";
import type { SemanticContract } from "./semantic-contract";

type Screen = SemanticContract["screens"][number];
type Composition = NonNullable<Screen["composition"]>;
type Format = "studio" | "queue" | "gallery" | "records";
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em", "para", "com", "meu", "meus", "minha", "minhas"]);
const stem = (w: string) => w.length > 3 ? w.replace(/(?:oes|aes)$/, "ao").replace(/([aeiou])is$/, "$1l").replace(/s$/, "") : w;
const core = (v: string) => plain(v).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map(stem);
const isRatio = (f: Field) => f.type === "status" && (f.options?.length ?? 0) > 0 && (f.options ?? []).every((o) => /^\d{1,2}:\d{1,2}$/.test(o.trim()));
const flowOf = (e: Entity) => e.fields.find((f) => f.type === "status" && (f.options?.length ?? 0) >= 2 && !isRatio(f));
/** Creative output: a format field (16:9…) or a media noun in the entity's own name. */
const isMedia = (e: Entity) => e.fields.some(isRatio) || /\b(?:videos?|imagens?|audios?|musicas?|artes?|designs?|clipes?|animacoes|animacao|banners?|thumbnails?)\b/.test(plain(`${e.label} ${e.singular}`));

/** What the screen name itself asks for; anything else is a plain record list. */
export function screenFormat(name: string): Format {
  const p = plain(name);
  if (/\b(?:estudio|studio|criacao|criar|gerar|gerador|editor|atelie|bancada)\b/.test(p)) return "studio";
  if (/\b(?:fila|etapas?|kanban|quadro|funil|pipeline|andamento|esteira|fluxo)\b/.test(p)) return "queue";
  if (/\b(?:galeria|biblioteca|acervo|historico|portfolio|vitrine|catalogo|colecao)\b/.test(p)) return "gallery";
  return "records";
}

function compositionFor(e: Entity, format: Format, name: string): Composition | null {
  const zone = (id: string, content: Composition["zones"][number]["content"], span = 1) => ({ id, parent: "root", layout: "flow" as const, columns: 1, span, content });
  const base = { version: "nexora.composition.v1" as const, topology: name.slice(0, 80), density: "comfortable" as const, metrics: [], facets: [], inspector: null };
  if (format === "studio") return { ...base, zones: [{ id: "root", parent: null, layout: "split", columns: 3, span: 1, content: "container" }, zone("console", "controls"), zone("palco", "stage", 2)] };
  // A queue needs real stages; without them the screen stays a list instead of an empty board.
  if (format === "queue" && flowOf(e)) return { ...base, zones: [{ id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" }, zone("fila", "queue")] };
  if (format === "gallery") return { ...base, zones: [{ id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" }, zone("galeria", "gallery")] };
  return null;
}

/** Entity a declared name talks about: shared words first; a functional name ("Estúdio") goes to the record that can fill it. */
function bind(name: string, entities: Entity[], format: Format): Entity | null {
  const n = core(name);
  const scored = entities.map((e) => ({ e, score: new Set([...core(e.label), ...core(e.singular)].filter((w) => n.includes(w))).size })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  if (scored[0] && scored[0].score > (scored[1]?.score ?? 0)) return scored[0].e;
  if (scored[0] && format === "queue") return scored.find((x) => flowOf(x.e))?.e ?? scored[0].e;
  if (scored[0]) return scored[0].e;
  // Operation names share no word with the record: "PDV" is the sale record, "Agenda" the scheduled one.
  const p = plain(name);
  const op = /\b(?:pdv|caixa|balcao|ponto de venda)\b/.test(p) ? entities.find((e) => /^(?:vendas?|pedidos?|comandas?)\b/.test(plain(e.label))) : /\b(?:agenda|calendario)\b/.test(p) ? entities.find((e) => inferAnatomy(e).view === "calendar") : undefined;
  if (op) return op;
  if (entities.length === 1) return entities[0] ?? null;
  if (format === "records") return null;
  const fit = entities.filter((e) => format === "queue" ? !!flowOf(e) : isMedia(e));
  return fit[0] ?? (format === "queue" ? null : entities[0] ?? null);
}

const unique = (base: string, taken: Screen[]) => {
  // Underscore ids: screens are cited by business requirements, whose keys do not allow hyphens.
  let id = `t_${plain(base).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32)}`;
  while (taken.some((s) => s.id === id || s.path === `/${id}`)) id = `${id.slice(0, 36)}_a`;
  return id;
};

export function nativeScreens(base: Screen[], req: Requirements, prompt: string): Screen[] {
  const out = base.map((s) => ({ ...s }));
  const names = declaredScreens(prompt);
  if (!names.length) {
    // No list from the owner: a creative record gets its workspace and its gallery; stages are added by the workspace policy.
    for (const e of req.entities.filter(isMedia)) {
      const def = out.find((s) => s.id === `ent_${e.slug}`);
      if (!def) continue;
      def.composition = compositionFor(e, "studio", e.label);
      if (out.length < 24) { const id = unique(`galeria-${e.slug}`, out); out.push({ ...def, id, path: `/${id}`, label: `Galeria · ${e.label}`.slice(0, 80), actions: [], composition: compositionFor(e, "gallery", e.label) }); }
    }
    // "Quero uma galeria de ensaios e uma fila de edição": a format asked in prose becomes an extra screen over a real record.
    for (const m of prompt.matchAll(/\b(?:uma?|a|o)\s+((?:galeria|fila|quadro|funil|acervo|vitrine|hist[oó]rico)\s+d[aeo]s?\s+[a-zà-ú]{3,30})/gi)) {
      const name = (m[1] ?? "").charAt(0).toUpperCase() + (m[1] ?? "").slice(1).toLowerCase(), format = screenFormat(name), e = bind(name, req.entities, format);
      const def = e ? out.find((s) => s.id === `ent_${e.slug}`) : undefined, composition = e ? compositionFor(e, format, name) : null;
      if (!e || !def || !composition || out.length >= 24 || out.some((s) => s.label === name)) continue;
      const id = unique(name, out);
      out.push({ ...def, id, path: `/${id}`, label: name, purpose: name, actions: [], composition });
    }
    return out;
  }
  const taken = new Set<string>();
  for (const name of names) {
    const sys = systemScreenKind(name);
    if (sys) {
      const t = out.find((s) => sys === "plans" ? s.id === "planos" : sys === "presentation" ? s.kind === "presentation" && s.id !== "planos" : s.kind === sys);
      if (t) t.label = name;
      continue;
    }
    // "Relatórios"/"Indicadores": the owner's name for the summary of real records, when no other listed name took it.
    if (/\b(?:relatorios?|indicadores|metricas|resumo|estatisticas|numeros)\b/.test(plain(name))) {
      const d = out.find((x) => x.kind === "dashboard" && !names.includes(x.label));
      if (d) { d.label = name; continue; }
    }
    const format = screenFormat(name), e = bind(name, req.entities, format);
    const def = e ? out.find((s) => s.id === `ent_${e.slug}`) : undefined;
    if (!e || !def) continue;
    const composition = compositionFor(e, format, name);
    if (!taken.has(e.slug)) { taken.add(e.slug); def.label = name; def.purpose = name; if (composition) def.composition = composition; continue; }
    if (out.length >= 24) continue;
    const id = unique(name, out);
    out.push({ ...def, id, path: `/${id}`, label: name, purpose: name, actions: [], composition });
  }
  // Declared order is the menu order; screens the owner did not list (still required to reach a record) follow.
  const rank = (s: Screen) => { const i = names.findIndex((n) => n === s.label); return i < 0 ? names.length : i; };
  return out.map((s, i) => ({ s, i })).sort((a, b) => (a.s.access === "authenticated" && b.s.access === "authenticated" ? rank(a.s) - rank(b.s) : 0) || a.i - b.i).map((x) => x.s);
}
