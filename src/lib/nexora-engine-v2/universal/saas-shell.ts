/** Free SaaS shell: the model composes brand, menu and frame around the untouched native screen. Pure. */
import { safeStyle, shellSchema, type UniversalSynthesis } from "./synthesis";
import { parseWireCss } from "./synthesis-wire";
import { escapeText as e } from "./content";
import { SAAS_ICONS, svgIcon } from "../saas/art-direction";

export type Shell = NonNullable<UniversalSynthesis["shell"]>;
type Wire = { t?: unknown; x?: unknown; s?: unknown; m?: unknown; r?: unknown; c?: unknown };
export const SHELL_MARK = "\u0000nx-shell-main\u0000";

/** Wire tree → flat nodes with their own id space (sh…), so shell classes never collide with composed screens inside it. */
export function shellFromWire(tree: unknown, labels: ReadonlyMap<string, string>): Shell | null {
  if (!tree || typeof tree !== "object") return null;
  const nodes: Array<Record<string, unknown>> = [];
  const walk = (n: Wire, depth: number): string => {
    const id = `sh${nodes.length}`, slot: Record<string, unknown> = { id }; nodes.push(slot);
    const r = typeof n.r === "string" ? n.r : "", target = r.startsWith("g:") ? r.slice(2) : null;
    const kids = Array.isArray(n.c) && depth < 10 ? (n.c as Wire[]).filter(c => c && typeof c === "object") : [];
    // Menu labels are the owner's screen names, never the model's wording.
    Object.assign(slot, { tag: n.t, text: target && labels.has(target) ? labels.get(target) : typeof n.x === "string" && n.x ? n.x : null, styles: parseWireCss(n.s), mobile: parseWireCss(n.m), binding: null, block: null, target, ...(r === "p:main" ? { slot: "main" } : {}) });
    slot.children = nodes.length > 80 ? [] : kids.map(c => walk(c, depth + 1));
    return id;
  };
  const root = walk(tree as Wire, 0);
  return { root, nodes } as unknown as Shell;
}

function paths(shell: Shell) {
  const map = new Map(shell.nodes.map(n => [n.id, n])), path = new Map<string, string[]>();
  const walk = (id: string, trail: string[]) => { if (path.has(id) || trail.length > 11) return; const n = map.get(id); if (!n) return; path.set(id, [...trail, id]); for (const c of n.children) walk(c, [...trail, id]); };
  walk(shell.root, []);
  return { map, path };
}
/** Deepest piece that holds every menu link: it becomes the navigation region. */
function navId(shell: Shell): string | null {
  const { path } = paths(shell), links = shell.nodes.filter(n => n.target).map(n => path.get(n.id) ?? []);
  if (!links.length || links.some(p => !p.length)) return null;
  let at = -1;
  for (let i = 0; i < Math.min(...links.map(p => p.length - 1)); i++) { if (links.every(p => p[i] === links[0]![i])) at = i; else break; }
  return at < 0 ? null : links[0]![at]!;
}

/** Fail closed: every workspace screen reachable exactly once with its own name, one native main, no data, safe CSS. */
export function shellIssues(raw: unknown, labels: ReadonlyMap<string, string>, brand: string): string[] {
  const parsed = shellSchema.safeParse(raw); if (!parsed.success) return ["Casca inválida."];
  const shell = parsed.data, issues: string[] = [], { map, path } = paths(shell);
  if (new Set(shell.nodes.map(n => n.id)).size !== shell.nodes.length || path.size !== shell.nodes.length) issues.push("Casca com peças repetidas, soltas ou profundas demais.");
  const edges = shell.nodes.flatMap(n => n.children);
  if (edges.includes(shell.root) || new Set(edges).size !== edges.length || edges.some(id => !map.has(id))) issues.push("Casca não é uma árvore.");
  const seen = new Set<string>(); let mains = 0;
  for (const n of shell.nodes) {
    if (!/^sh\d+$/.test(n.id)) issues.push(`${n.id}: identificador fora da casca.`);
    if (n.binding || n.block || n.tag === "h1") issues.push(`${n.id}: a casca não tem dados nem título de tela.`);
    if (n.slot != null) { mains++; if (n.slot !== "main" || n.children.length || n.text || n.target) issues.push(`${n.id}: área da tela deve ser vazia.`); }
    if ((n.tag === "a") !== !!n.target) issues.push(`${n.id}: link deve apontar para uma tela.`);
    if (n.target) { if (!labels.has(n.target) || seen.has(n.target) || n.text !== labels.get(n.target) || n.children.length) issues.push(`${n.id}: menu exige cada tela uma vez, com o nome dela.`); seen.add(n.target); }
    else if (n.text && n.text !== brand && (n.text.length > 40 || /\d|R\$|%/.test(n.text))) issues.push(`${n.id}: texto fora do contrato.`);
    for (const st of [...n.styles, ...n.mobile]) if (!safeStyle(st.property, st.value)) issues.push(`${n.id}: CSS recusado (${st.property}).`);
  }
  if (mains !== 1) issues.push("Casca exige uma área de tela.");
  const mainPath = path.get(shell.nodes.find(n => n.slot != null)?.id ?? "") ?? [];
  if (mainPath.slice(0, -1).some(id => !["div", "section", "article", "aside", "header", "footer"].includes(map.get(id)?.tag ?? ""))) issues.push("Área da tela exige contêineres de layout.");
  if (seen.size !== labels.size) issues.push("Menu incompleto.");
  const nav = navId(shell), main = shell.nodes.find(n => n.slot != null);
  if (!nav || !map.get(nav) || (main && path.get(main.id)?.includes(nav))) issues.push("Menu precisa de um contêiner próprio, separado da área da tela.");
  return issues;
}

/** Functional guard only (scroll, focus, current page, phone strip); look and geometry come from the tree. */
export const SHELL_CSS = `.nx-ws.nx-shell-free{grid-template-columns:minmax(0,1fr)}.nu-shell{min-width:0;min-height:100vh}.nu-shell .nu-shell-main{min-width:0;flex:1 1 0%}.nu-shell-main>.nx-main{width:100%;box-sizing:border-box}.nu-shell [class^="nuf-sh"]{min-width:0;box-sizing:border-box}.nu-shell ul[class^="nuf-sh"]{list-style:none;margin:0;padding:0}.nu-shell a[class^="nuf-sh"]{display:flex;align-items:center;gap:10px;min-height:40px;color:inherit;text-decoration:none}.nu-shell a[class^="nuf-sh"] svg{width:18px;height:18px;flex:none}.nu-shell a[class^="nuf-sh"]:hover{background:var(--nu-soft)}.nu-shell a[class^="nuf-sh"]:focus-visible{outline:2px solid var(--nu-primary);outline-offset:2px}.nu-shell a[class^="nuf-sh"][aria-current="page"]{color:var(--nu-primary);background:var(--nu-soft);font-weight:600}
@media(min-width:861px){.nu-shell aside[class^="nuf-sh"]{position:sticky;top:0;align-self:start;max-height:100vh;overflow-y:auto}}
@media(max-width:860px){.nu-shell .nu-shell-root{display:block}.nu-shell .nu-shell-nav.nu-shell-nav{display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:4px;overflow-x:auto;max-width:100%;width:auto;font-size:0}.nu-shell .nu-shell-nav .nu-shell-in{display:contents}.nu-shell .nu-shell-nav a[class^="nuf-sh"]{flex:0 0 auto;white-space:nowrap;font-size:.8125rem;min-height:44px;padding:0 12px;width:auto}}`;

/** The tree split around the native main, plus its CSS. Link decoration (current page, owner-only, icon) is applied per screen. */
export function renderShell(shell: Shell, route: (id: string) => string): { head: string; tail: string; css: string } {
  const { map, path } = paths(shell), nav = navId(shell);
  const draw = (id: string): string => {
    const n = map.get(id)!; if (n.slot != null) return `<div class="nuf-${n.id} nu-shell-main">${SHELL_MARK}</div>`;
    const inside = nav && id !== nav && path.get(id)?.includes(nav) && !n.target;
    const cls = `nuf-${n.id}${id === shell.root ? " nu-shell-root" : ""}${id === nav ? " nu-shell-nav" : ""}${inside ? " nu-shell-in" : ""}`;
    return `<${n.tag} class="${cls}"${id === nav ? ' role="navigation" aria-label="Telas"' : ""}${n.target ? ` href="${e(route(n.target))}"` : ""}>${n.target ? `<span>${e(n.text ?? "")}</span>` : e(n.text ?? "") + n.children.map(draw).join("")}</${n.tag}>`;
  };
  const rules = (mobile: boolean) => shell.nodes.map(n => { const st = mobile ? n.mobile : n.styles; return st.length ? `.nu-shell .nuf-${n.id}{${st.map(s => `${s.property}:${s.value}`).join(";")}}` : ""; }).join("");
  const [head = "", tail = ""] = `<div class="nu-shell">${draw(shell.root)}</div>`.split(SHELL_MARK);
  return { head, tail, css: rules(false) + `@media(max-width:860px){${rules(true)}}` + SHELL_CSS };
}
const ASIDE = '<aside class="nx-side">';
/** What the native menu of one screen states: its links, the current one, owner-only ones and their icons. */
export function nativeNav(section: string): { hrefs: string[]; current: string | null; owner: Set<string>; icons: Map<string, string>; labels: Map<string, string>; from: number; to: number } | null {
  const from = section.indexOf(ASIDE), to = from < 0 ? -1 : section.indexOf("</aside>", from); if (to < 0) return null;
  const links = [...section.slice(from, to).matchAll(/<a class="nx-nav" href="(#s-[^"]+)"([^>]*)>(<svg[\s\S]*?<\/svg>)?<span>([^<]*)<\/span>/g)];
  return { hrefs: links.map(m => m[1]!), current: links.find(m => m[2]!.includes('aria-current="page"'))?.[1] ?? null, owner: new Set(links.filter(m => m[2]!.includes('data-nx-aud="owner"')).map(m => m[1]!)), icons: new Map(links.filter(m => m[3]).map(m => [m[1]!, m[3]!])), labels: new Map(links.map(m => [m[1]!, m[4]!])), from, to: to + 8 };
}
/** Every workspace screen receives the same frame; a menu that differs from the native one refuses the shell. */
export function applyShell(html: string, shell: Shell, route: (id: string) => string): { html: string; css: string } | null {
  const draw = renderShell(shell, route), want = shell.nodes.filter(n => n.target).map(n => route(n.target!)).sort().join("|");
  let out = html, at = 0, count = 0;
  for (;;) {
    const from = out.indexOf('<section id="s-', at); if (from < 0) break;
    const next = out.indexOf('<section id="s-', from + 1), toast = out.indexOf('<div class="nx-toast"', from), close = out.lastIndexOf("</section>", next >= 0 ? next : toast >= 0 ? toast : out.length), open = out.indexOf(">", from) + 1;
    at = from + 1;
    if (close < open || !/^<section[^>]*class="nx-screen nx-ws/.test(out.slice(from, open))) continue;
    const nav = nativeNav(out.slice(open, close)); if (!nav || nav.from !== 0 || [...nav.hrefs].sort().join("|") !== want) return null;
    // Names shown are the native ones, including system screens the contract does not list.
    if (shell.nodes.some(n => n.target && e(n.text ?? "") !== nav.labels.get(route(n.target)))) return null;
    const main = out.slice(open + nav.to, close).replace(/^\s+/, ""); if (!main.startsWith('<div class="nx-main">') || main.includes(SHELL_MARK)) return null;
    const decorate = (part: string) => part.replace(/<a class="(nuf-sh\d+)" href="([^"]+)"><span>/g, (_m, c: string, h: string) => `<a class="${c}" href="${h}"${nav.owner.has(h) ? ' data-nx-aud="owner"' : ""}${nav.current === h ? ' aria-current="page"' : ""}>${nav.icons.get(h) ?? ""}<span>`);
    const head = decorate(draw.head), tail = decorate(draw.tail);
    const tag = out.slice(from, open).replace('class="nx-screen nx-ws', 'class="nx-screen nx-ws nx-shell-free');
    out = out.slice(0, from) + tag + head + main + tail + out.slice(close); count++;
  }
  return count ? { html: out, css: draw.css } : null;
}
/** The saved document must carry exactly the validated frame around each native main. */
export function auditShell(html: string, shell: Shell | undefined, route: (id: string) => string, owner: ReadonlySet<string>): string[] {
  const sections = html.split('<section id="s-').slice(1).map(s => { const t = s.indexOf('<div class="nx-toast"'); return t < 0 ? s : s.slice(0, t); }).filter(s => /^[^>]*class="nx-screen nx-ws/.test(s));
  if (!shell) return html.includes('class="nu-shell"') ? ["Casca sem contrato."] : [];
  const draw = renderShell(shell, route);
  for (const s of sections) {
    const body = s.slice(s.indexOf(">") + 1, s.lastIndexOf("</section>")), cut = body.indexOf('<div class="nx-main">');
    // Decoration is presentation only, but owner markers and SVGs are verified before stripping them.
    const links = [...body.matchAll(/<a class="(nuf-sh\d+)" href="([^"]+)"([^>]*)>(<svg[\s\S]*?<\/svg>)?<span>/g)], safeIcons = new Set(Object.keys(SAAS_ICONS).map(svgIcon));
    if (links.length !== shell.nodes.filter(n => n.target).length || new Set(links.map(m => m[1])).size !== links.length) return ["Menu salvo divergente."];
    for (const m of links) {
      if (!m[4] || !safeIcons.has(m[4])) return ["Ícone da casca divergente."];
      if (m[3]!.includes('data-nx-aud="owner"') !== owner.has(m[2]!) || m[3]!.replace(/ data-nx-aud="owner"| aria-current="page"/g, "")) return ["Visibilidade do menu divergente."];
    }
    const byClass = new Map(links.map(m => [m[1]!, m]));
    const decorate = (part: string) => part.replace(/<a class="(nuf-sh\d+)" href="([^"]+)"><span>/g, (_m, c: string, h: string) => { const link = byClass.get(c); return link?.[2] === h ? link[0] : "\u0000"; });
    if (cut < 0 || body.slice(0, cut) !== decorate(draw.head) || !body.endsWith(decorate(draw.tail)) || body.includes(ASIDE)) return ["Casca salva divergente."];
  }
  return sections.length ? [] : ["Casca sem telas."];
}
