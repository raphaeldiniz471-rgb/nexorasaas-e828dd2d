/** Free composition over the native website: the model owns the opening and the order; functional sections are placed whole. */
import { buildUniversalIR } from "../ir/builder";
import { validateIR, type UniversalIR } from "../ir/schema";
import { renderSynthesis, validateSynthesis, type UniversalSynthesis } from "./synthesis";
import { safeJSON } from "./content";

export const SITE_HOME = "inicio";
export type SiteSection = { id: string; key: string; title: string; html: string; free: boolean; texts: string[] };
export type SiteAction = { key: string; label: string; href: string };
export type SiteDoc = { before: string; after: string; cover: string | null; brand: string; title: string; lead: string; sections: SiteSection[]; actions: SiteAction[] };

const plain = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();
const textsOf = (html: string) => [...html.matchAll(/>([^<>]+)</g)].map(m => plain(m[1] ?? "")).filter(Boolean);
const DATA = /(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/;

/** Reads the native free-site document; null for anything else (showcase-only, apps, older pages). */
export function readSiteDoc(html: string): SiteDoc | null {
  if (!/<body[^>]*\bdata-nx-site="free"/.test(html)) return null;
  const open = html.match(/<main id="inicio">/), from = open ? (open.index ?? -1) + open[0].length : -1, to = html.indexOf("</main>", from);
  if (from < 0 || to < 0) return null;
  const parts = html.slice(from, to).match(/<section\b[\s\S]*?<\/section>/g) ?? [];
  const hero = parts[0];
  if (!hero || !/data-section="hero"/.test(hero) || parts.join("") !== html.slice(from, to)) return null;
  const keys = new Set<string>(), sections: SiteSection[] = [];
  for (const part of parts.slice(1)) {
    const id = part.match(/^<section id="([^"]+)"/)?.[1], title = plain(part.match(/<h2>([\s\S]*?)<\/h2>/)?.[1] ?? "");
    const key = `s_${(id ?? "").toLowerCase().replace(/[^a-z0-9]/g, "_")}`.slice(0, 40);
    if (!id || !title || keys.has(key)) return null;
    keys.add(key);
    // Only plain copy may be redrawn; anything with a link, form, picture, price or behaviour stays native.
    const free = !/<(?:a|form|img|button|input|select|textarea|video|iframe|picture|dl)\b|R\$|data-(?!section|spy|reveal|shape)/.test(part);
    sections.push({ id, key, title, html: part, free, texts: textsOf(part) });
  }
  const actions = [...hero.matchAll(/<a class="nx-sc-btn[^"]*" href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m, i) => ({ key: `acao_${i + 1}`, href: plain(m[1] ?? ""), label: plain(m[2] ?? "") })).filter(a => /^https:\/\//.test(a.href));
  return { before: html.slice(0, from), after: html.slice(to), cover: hero.match(/<img class="nx-sc-cover"[^>]*>/)?.[0] ?? null, brand: plain(html.match(/<strong class="nx-sc-logo">([\s\S]*?)<\/strong>/)?.[1] ?? ""), title: plain(hero.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? ""), lead: plain(hero.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? ""), sections, actions };
}

/** One composed page; native sections and real contact actions exist only as navigation targets. */
export function siteSynthesisIR(doc: SiteDoc): UniversalIR {
  const ir = buildUniversalIR({ prompt: "Crie um site institucional.", brand: doc.brand || "Site" });
  const page = (id: string, label: string) => ({ id, path: id === SITE_HOME ? "/" : `/${id}`, label, access: "public" as const, blocks: ["presentation" as const], entitySlug: null });
  ir.entities = [];
  ir.screens = [page(SITE_HOME, doc.brand || "Início"), ...doc.sections.map(s => page(s.key, s.title)), ...doc.actions.map(a => page(a.key, a.label))];
  ir.modules = ir.modules.filter(m => m.block === "presentation").map(m => ({ ...m, screenIds: ir.screens.map(s => s.id), entitySlugs: [] }));
  ir.flows = [];
  const checked = validateIR(ir); if (!checked.ok) throw new Error("Contrato incompatível com a síntese.");
  return checked.ir;
}

/** Structure only: every functional section placed once, owner copy literal, real targets, a way to make contact. */
export function validateSiteSynthesis(raw: unknown, doc: SiteDoc): { ok: true; synthesis: UniversalSynthesis } | { ok: false; issues: string[] } {
  const checked = validateSynthesis(raw, siteSynthesisIR(doc), { slots: doc.sections.map(s => s.key) });
  if (!checked.ok) return checked;
  const s = checked.synthesis, sc = s.screens[0], issues: string[] = [];
  if (s.screens.length !== 1 || sc?.id !== SITE_HOME || s.bindings.length) return { ok: false, issues: ["O site aceita uma única página composta, sem dados."] };
  const texts = new Set(sc.nodes.map(n => plain(n.text ?? "")).filter(Boolean)), placed = new Set(sc.nodes.map(n => n.slot).filter(Boolean));
  if (sc.nodes.some(n => n.block || n.target === SITE_HOME)) issues.push("Encaixe ou destino inválido.");
  for (const sec of doc.sections) {
    if (placed.has(sec.key)) continue;
    if (!sec.free) issues.push(`Seção funcional ausente: ${sec.title}.`);
    else if (sec.texts.some(t => !texts.has(t))) issues.push(`Texto do dono alterado em ${sec.title}.`);
  }
  // A title dictated by the owner stays the page title; the brand alone leaves the headline free.
  if (doc.title && plain(sc.nodes.find(n => n.tag === "h1")?.text ?? "") !== doc.title) issues.push("Título do dono ausente.");
  if (doc.lead && !texts.has(doc.lead)) issues.push("Texto de apoio validado ausente.");
  const main = doc.actions[0];
  if (main && !sc.nodes.some(n => n.target === main.key)) issues.push("Contato principal ausente.");
  return issues.length ? { ok: false, issues } : checked;
}

const SITE_BRIDGE_CSS = `.nx-site-free{--nu-bg:var(--bg);--nu-fg:var(--fg);--nu-muted:var(--mut);--nu-surface:var(--card);--nu-primary:var(--acc);--nu-on-primary:var(--acc-fg);--nu-line:var(--line);--nu-soft:color-mix(in oklab,var(--fg) 5%,transparent);--nu-radius:18px;--nu-shadow:0 18px 50px -28px color-mix(in oklab,var(--fg) 45%,transparent);display:block;min-width:0}.nx-site-free [class^="nuf-"]{min-width:0;overflow-wrap:anywhere}:where(.nx-site-free) a[class^="nuf-"]{color:inherit;text-decoration:none}:where(.nx-site-free) :is(ul,h1,h2,h3,h4,p)[class^="nuf-"]{margin:0}:where(.nx-site-free) ul[class^="nuf-"]{list-style:none;padding:0}.nx-site-free .nu-free h1[class]{text-wrap:balance}.nx-site-cover{margin:0;max-height:min(62vh,560px);overflow:hidden}.nx-site-cover img{display:block;width:100%;height:100%;object-fit:cover;position:static}@media(max-width:700px){.nx-site-free .nu-free h1[class]{font-size:clamp(1.6rem,7.4vw,2rem);line-height:1.12}.nx-site-free .nu-free h2[class]{font-size:clamp(1.3rem,6vw,1.65rem)}.nx-site-free .nu-free>[class]{max-width:100%;padding-inline:16px}}`;

/** Native document + accepted composition → delivered page; null keeps the native page. */
export function applySiteSynthesis(html: string, raw: unknown): string | null {
  const doc = readSiteDoc(html); if (!doc) return null;
  const checked = validateSiteSynthesis(raw, doc); if (!checked.ok) return null;
  const sc = checked.synthesis.screens[0]!;
  const href = (id: string) => { const sec = doc.sections.find(s => s.key === id); return sec ? `#${sec.id}` : doc.actions.find(a => a.key === id)?.href ?? ""; };
  const draw = renderSynthesis(sc, () => "", href, id => `<!--nx-slot:${id}-->`);
  let body = draw.html.replace(/ href="https:\/\/[^"]*"/g, m => `${m} target="_blank" rel="noopener noreferrer"`);
  const placed = new Set(sc.nodes.map(n => n.slot).filter(Boolean));
  for (const sec of doc.sections) {
    if (placed.has(sec.key)) { body = body.replace(`<!--nx-slot:${sec.key}-->`, () => sec.html); continue; }
    // A redrawn section keeps its menu anchor on the node that carries its title.
    const node = sc.nodes.find(n => plain(n.text ?? "") === sec.title), mark = node ? ` class="nuf-${node.id}"` : "";
    if (!node || !body.includes(mark)) return null;
    body = body.replace(mark, () => `${mark} id="${sec.id}"`);
  }
  const main = `<div class="nx-site-free" data-nx-universal="${SITE_HOME}">${doc.cover ? `<figure class="nx-site-cover">${doc.cover}</figure>` : ""}${body}</div>`;
  let saved = false;
  const out = (doc.before + main + doc.after).replace(DATA, (_m, a: string, text: string, z: string) => { const d = JSON.parse(text); d.universal = { composition: checked.synthesis }; saved = true; return a + safeJSON(d) + z; });
  return saved ? out.replace("</head>", `<style id="nx-universal-bridge">${SITE_BRIDGE_CSS}${draw.css}</style></head>`) : null;
}

/** Saved composition, if any (the chat editor re-applies it over the page it just rebuilt). */
export function savedSiteComposition(html: string): unknown {
  try { return JSON.parse(html.match(DATA)?.[2] ?? "{}").universal?.composition ?? null; } catch { return null; }
}
