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

/** Reads native free-site, showcase and public universal documents; null for unrelated or incomplete pages. */
function topLevelSections(html: string): string[] | null {
  const parts: string[] = []; let cursor = 0;
  while (cursor < html.length) { while (/\s/.test(html[cursor] ?? "")) cursor++; if (cursor >= html.length) break;
    const open = html.slice(cursor).match(/^<section\b[^>]*>/i); if (!open) return null;
    const begin = cursor; cursor += open[0].length; let depth = 1; const token = /<\/?section\b[^>]*>/gi; token.lastIndex = cursor; let match: RegExpExecArray | null;
    while ((match = token.exec(html))) { if (/^<\/section/i.test(match[0])) depth--; else if (!/\/>$/.test(match[0])) depth++; if (depth === 0) { cursor = token.lastIndex; break; } }
    if (depth !== 0) return null; parts.push(html.slice(begin, cursor));
  } return parts;
}

export function readSiteDoc(html: string): SiteDoc | null {
  const body = html.match(/<body\b([^>]*)>/i)?.[1] ?? "";
  const isUniversal = /\bclass\s*=\s*"[^"]*\bnx-universal\b[^"]*"/i.test(body);
  const siteMode = body.match(/\bdata-nx-site\s*=\s*"(free|showcase)"/i)?.[1];
  if (!isUniversal && !siteMode) return null;
  if (isUniversal) { const raw = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1]; try { if (!raw || JSON.parse(raw).screen?.access !== "public") return null; } catch { return null; } }
  const open = html.match(/<main\b(?=[^>]*\bid\s*=\s*"(?:inicio|screen_inicio|screen_[^"]+)")[^>]*>/i);
  const from = open ? (open.index ?? -1) + open[0].length : -1; const to = html.indexOf("</main>", from); if (from < 0 || to < 0) return null;
  const mainContent = html.slice(from, to);
  // Universal compositions may wrap native sections in layout divs. Collect balanced
  // outer sections regardless of those wrappers; never mistake nested sections for peers.
  const universalParts: string[] = [];
  if (isUniversal) {
    const token = /<section\\b[^>]*>|<\\/section\\s*>/gi; let depth = 0, start = -1, match: RegExpExecArray | null;
    while ((match = token.exec(mainContent))) {
      if (/^<section\\b/i.test(match[0])) { if (depth === 0) start = match.index; depth++; }
      else if (depth > 0 && --depth === 0 && start >= 0) { universalParts.push(mainContent.slice(start, token.lastIndex)); start = -1; }
    }
    if (depth !== 0) return null;
  }
  const parts = isUniversal ? universalParts : topLevelSections(mainContent);
  if (!parts?.length) return null; const hero = parts[0]!;
  const universalHero = isUniversal && /\bclass\s*=\s*"[^"]*\bnu-hero\b[^"]*"/i.test(hero); const legacyHero = !isUniversal && /data-section="hero"/.test(hero); if (!universalHero && !legacyHero) return null;
  const keys = new Set<string>(), sections: SiteSection[] = [];
  for (const part of parts.slice(1)) { if (isUniversal && !/\bclass\s*=\s*"[^"]*\bnu-block\b[^"]*"/i.test(part)) return null;
    const id = part.match(/\bid\s*=\s*"([^"]+)"/i)?.[1] ?? part.match(/\baria-labelledby\s*=\s*"([^"]+)"/i)?.[1];
    const title = plain(part.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? ""); const sourceId = id ?? part.match(/\bdata-nx-block\s*=\s*"([^"]+)"/i)?.[1] ?? "";
    const key = `s_${sourceId.toLowerCase().replace(/[^a-z0-9]/g, "_")}`.slice(0, 40); if (!sourceId || !title || keys.has(key)) return null; keys.add(key);
    const free = !/<(?:a|form|img|button|input|select|textarea|video|iframe|picture|dl)\b|R\$|data-(?!section|spy|reveal|shape)/i.test(part);
    sections.push({ id: sourceId, key, title, html: part, free, texts: textsOf(part) });
  }
  const actionPattern = isUniversal ? /<a\b(?=[^>]*\bclass="[^"]*\bnu-cta\b[^"]*")(?=[^>]*\bhref="([^"]+)")[^>]*>([^<]+)<\/a>/gi : /<a class="nx-sc-btn[^"]*" href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
  const actions = [...hero.matchAll(actionPattern)].map((m, i) => ({ key: `acao_${i + 1}`, href: plain(m[1] ?? ""), label: plain(m[2] ?? "") })).filter(x => /^https:\/\//i.test(x.href));
  const brand = isUniversal ? plain(html.match(/<header\b[^>]*class="[^"]*\bnu-header\b[^"]*"[^>]*>[\s\S]*?<strong\b[^>]*>([\s\S]*?)<\/strong>/i)?.[1] ?? "") : plain(html.match(/<strong class="nx-sc-logo">([\s\S]*?)<\/strong>/)?.[1] ?? "");
  const title = plain(hero.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "");
  const lead = plain((isUniversal ? hero.match(/<p\b[^>]*class="[^"]*\bnu-lead\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i) : hero.match(/<p>([\s\S]*?)<\/p>/))?.[1] ?? "");
  const cover = isUniversal ? hero.match(/<img\b[^>]*>/i)?.[0] ?? null : hero.match(/<img class="nx-sc-cover"[^>]*>/)?.[0] ?? null;
  return { before: html.slice(0, from), after: html.slice(to), cover, brand, title, lead, sections, actions };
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
