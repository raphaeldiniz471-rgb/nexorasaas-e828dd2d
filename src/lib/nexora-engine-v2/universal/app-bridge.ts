/** Free card geometry over the existing booking/tab executors; no second action runtime. */
import { buildUniversalIR } from "../ir/builder";
import { applyBookingShell, applyTabsShell, CARD_KINDS, CARD_TOKENS, sanitizeAppTemplate, sanitizeCards } from "../shell";
import { renderSynthesis, validateSynthesis, type UniversalSynthesis } from "./synthesis";
import { safeJSON } from "./content";

export type AppTemplate = { id: string; tokens: readonly string[]; required: readonly string[]; actions: readonly string[]; title: string };
export type AppDoc = { kind: "booking" | "tabs" | "modular" | "store" | "delivery" | "personal" | "media"; templates: AppTemplate[] };
const BOOKING: AppTemplate[] = [
  { id: "hero", tokens: ["brand", "tagline", "hours"], required: ["brand"], actions: ["book"], title: "brand" },
  { id: "service", tokens: ["name", "price", "minutes", "category"], required: ["name", "price", "minutes"], actions: ["book", "detail"], title: "name" },
  { id: "staff", tokens: ["name", "role", "initials"], required: ["name"], actions: [], title: "name" },
];
const TABS: AppTemplate[] = [
  { id: "item", tokens: ["name", "detail", "price", "label"], required: ["name", "price"], actions: ["go"], title: "name" },
  { id: "info", tokens: ["text"], required: ["text"], actions: [], title: "text" },
];
const MODULAR: AppTemplate[] = CARD_KINDS.map(id => ({ id, tokens: CARD_TOKENS, required: id === "scale" ? ["name", "scale"] : ["name"], actions: id === "scale" ? [] : [id === "water" ? "water" : id === "task" || id === "dose" ? "check" : "open"], title: "name" }));
// Cards of these four runtimes are drawn in the browser; photo, favourite, stock, cart, tracking and player stay native around the template.
const STORE: AppTemplate[] = [{ id: "product", tokens: ["name", "detail", "price", "category", "label"], required: ["name", "price"], actions: ["buy", "add"], title: "name" }];
const DELIVERY: AppTemplate[] = [{ id: "dish", tokens: ["name", "detail", "price", "category"], required: ["name", "price"], actions: ["pick"], title: "name" }];
const PERSONAL: AppTemplate[] = [{ id: "record", tokens: ["title", "detail", "category"], required: ["title"], actions: ["view"], title: "title" }];
const MEDIA: AppTemplate[] = [{ id: "track", tokens: ["name", "by", "duration"], required: ["name"], actions: ["listen"], title: "name" }];
const ACTION_TEXT: Record<string, string> = { buy: "{{label}}", add: "+ Sacola", pick: "Escolher", view: "Abrir", listen: "Abrir", go: "{{label}}", detail: "Ver detalhes", book: "Agendar", water: "Adicionar 250 ml", check: "{{check}}", open: "Abrir" };
export const actionText = (action: string) => ACTION_TEXT[action] ?? "";
/** Native frame pieces whose look the composition may set; element, position and behaviour stay with each executor. `on` is its selected state. */
type Part = { sel: string; on?: string; onCss?: string };
const PICK = "background:var(--nu-primary);color:var(--nu-on-primary);border-color:var(--nu-primary)", CUR = "color:var(--nu-primary)";
const CHROME: Record<AppDoc["kind"], Record<string, Part>> = {
  booking: { nav: { sel: ".nav" }, navitem: { sel: ".nav button", on: ".nav button[aria-current=true]", onCss: CUR }, sheet: { sel: ".sh" }, chip: { sel: ".days button,.chips button", on: ".days button.on,.chips button.on", onCss: PICK }, slot: { sel: ".slots button", on: ".slots button.on", onCss: PICK }, field: { sel: "input" } },
  tabs: { nav: { sel: ".m-nav" }, navitem: { sel: ".m-nav button", on: ".m-nav button.nx-cur", onCss: CUR }, primary: { sel: ".go" }, field: { sel: "input" } },
  modular: { top: { sel: ".m-top" }, nav: { sel: ".m-nav" }, navitem: { sel: ".m-nav button", on: ".m-nav button[aria-current=page]", onCss: CUR }, sheet: { sel: ".m-sheet" }, primary: { sel: ".m-btn" }, chip: { sel: ".m-days button", on: ".m-days button[aria-pressed=true]", onCss: PICK }, field: { sel: ".m-in" } },
  store: { top: { sel: ".side" }, nav: { sel: ".nx-bnav" }, navitem: { sel: ".nx-bnav button", on: ".nx-bnav button[aria-current=true]", onCss: CUR }, sheet: { sel: ".nx-sheet,.nx-drawer,.nx-modal" }, primary: { sel: ".nx-sbar button[data-addn]" }, chip: { sel: ".nx-chips button", on: ".nx-chips button:not(.ghost)", onCss: PICK }, field: { sel: ".nx-hsrch input" } },
  delivery: { top: { sel: ".app>header" }, nav: { sel: ".app>nav" }, navitem: { sel: ".app>nav button", on: ".app>nav button.on", onCss: CUR }, sheet: { sel: ".sh" }, primary: { sel: ".btn:not(.ghost)" }, chip: { sel: ".chips button", on: ".chips button.on", onCss: PICK } },
  personal: { top: { sel: "header" }, nav: { sel: ".m-nav" }, navitem: { sel: ".m-nav button", on: ".m-nav button.on", onCss: CUR }, sheet: { sel: ".sh form" }, primary: { sel: ".hact" }, chip: { sel: ".chips button", on: ".chips button.on", onCss: PICK } },
  media: { top: { sel: ".top" }, nav: { sel: ".tabs" }, navitem: { sel: ".tabs button", on: ".tabs button[aria-current=true]", onCss: CUR }, player: { sel: ".bar" } },
};
export const CHROME_ID = "chrome";
const CHROME_PROPS = new Set(["padding", "gap", "row-gap", "column-gap", "align-items", "justify-content", "font-size", "font-weight", "letter-spacing", "line-height", "text-align", "text-transform", "border", "border-top", "border-bottom", "border-left", "border-right", "border-radius", "background", "color", "box-shadow", "backdrop-filter"]);
/** Sizes that could push a fixed bar or a touch target off a 351px phone are not carried over. */
const fits = (p: string, v: string) => !["padding", "gap", "row-gap", "column-gap", "font-size"].includes(p) || (/^[\d.\spxrem]+$/.test(v) && [...v.matchAll(/([\d.]+)(px|rem)?/g)].every(m => Number(m[1]) * (m[2] === "rem" ? 16 : 1) <= (p === "font-size" ? 20 : 28) && (m[2] || Number(m[1]) === 0)) && (p !== "font-size" || parseFloat(v) * (v.endsWith("rem") ? 16 : 1) >= 11));
export const chromeParts = (kind: AppDoc["kind"]) => Object.keys(CHROME[kind]);
export const cardTemplates = (doc: AppDoc) => doc.templates.filter(t => t.id !== CHROME_ID);
function chromeCss(kind: AppDoc["kind"], sc: UniversalSynthesis["screens"][number]): string {
  const bodyClass = kind === "store" ? ".nx-store" : "";
  const scope = (list: string) => list.split(",").map(x => `html body${bodyClass} ${x}`).join(",");
  const rules = (mobile: boolean) => sc.nodes.map(n => {
    const part = CHROME[kind][/^\{\{(\w+)\}\}$/.exec(n.text ?? "")?.[1] ?? ""]; if (!part) return "";
    const all = (mobile ? n.mobile : n.styles).filter(x => CHROME_PROPS.has(x.property) && fits(x.property, x.value));
    // A new surface always brings its own text colour, so a piece never ends with unreadable labels.
    const st = all.some(x => x.property === "color") ? all : all.filter(x => x.property !== "background"); if (!st.length) return "";
    // A restyled piece keeps a visible selected state, drawn with the project's own accent.
    const primary = st.some(x => x.property === "background" && x.value === "var(--nu-primary)");
    return `${scope(part.sel)}{${st.map(x => `${x.property}:${primary && x.property === "color" ? "var(--nu-on-primary)" : x.value}`).join(";")}}${part.on && st.some(x => x.property === "background" || x.property === "color") ? `${scope(part.on)}{${part.onCss}}` : ""}`;
  }).join("");
  const mobile = rules(true);
  return rules(false) + (mobile ? `@media(max-width:700px){${mobile}}` : "");
}
const withChrome = (doc: AppDoc | null): AppDoc | null => doc && { ...doc, templates: [...doc.templates, { id: CHROME_ID, tokens: ["brand", ...chromeParts(doc.kind)], required: ["brand", ...chromeParts(doc.kind)], actions: [], title: "brand" }] };
export const readAppDoc = (html: string): AppDoc | null => withChrome(readCards(html));
function readCards(html: string): AppDoc | null {
  if (html.includes('data-app="booking"') && html.includes('id="bk-data"')) return { kind: "booking", templates: BOOKING };
  if (html.includes('data-app="tabbed"')) {
    const templates = TABS.filter(t => html.includes(`data-k="${t.id}"`));
    return templates.length ? { kind: "tabs", templates } : null;
  }
  if (html.includes('data-app="modular"')) {
    try {
      const data = JSON.parse(html.match(/id="m-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
      if (!Array.isArray(data.features)) return null;
      const kinds = new Set(data.features.map((f: { k?: string }) => f.k ?? "task"));
      const templates = MODULAR.filter(t => kinds.has(t.id));
      return templates.length ? { kind: "modular", templates } : null;
    } catch { return null; }
  }
  if (!html.includes("function nxCard(")) return null; // documents saved before the card hook keep their own drawing
  if (html.includes('data-app="delivery"')) return { kind: "delivery", templates: DELIVERY };
  if (html.includes('data-app="media"')) return { kind: "media", templates: MEDIA };
  // Workout layouts draw their own exercise cards.
  if (html.includes('data-app="chameleon"')) return /<body[^>]*\bl-gym\b/.test(html) ? null : { kind: "personal", templates: PERSONAL };
  if (/id="nx-data">[^<]*"kind":"store"/.test(html)) return { kind: "store", templates: STORE };
  return null;
}
export function appSynthesisIR(doc: AppDoc) {
  // These are visual specimens, not account screens or new business capabilities.
  const ir = buildUniversalIR({ prompt: "Crie um site institucional.", brand: "Interface" });
  const actions = [...new Set(doc.templates.flatMap(t => t.actions))];
  ir.entities = []; ir.flows = [];
  ir.screens = [...doc.templates.map(t => ({ id: t.id, path: `/${t.id}`, label: t.id, access: "public" as const, blocks: ["presentation" as const], entitySlug: null })), ...actions.map(a => ({ id: `action_${a}`, path: `/${a}`, label: a, access: "public" as const, blocks: ["presentation" as const], entitySlug: null }))];
  ir.modules = ir.modules.filter(m => m.block === "presentation").map(m => ({ ...m, screenIds: ir.screens.map(s => s.id), entitySlugs: [] }));
  return ir;
}
export function validateAppSynthesis(raw: unknown, doc: AppDoc) {
  const checked = validateSynthesis(raw, appSynthesisIR(doc));
  if (!checked.ok) return checked;
  const s = checked.synthesis, issues: string[] = [];
  if (s.bindings.length || s.screens.length !== doc.templates.length) issues.push("Somente os cartões solicitados são aceitos.");
  for (const t of doc.templates) {
    const screen = s.screens.find(sc => sc.id === t.id);
    if (!screen) { issues.push(`Cartão ausente: ${t.id}.`); continue; }
    const tokens = screen.nodes.map(n => n.text ?? "");
    if (screen.nodes.find(n => n.tag === "h1")?.text !== `{{${t.title}}}`) issues.push("Título deve vir do registro nativo.");
    if (t.required.some(k => !tokens.includes(`{{${k}}}`))) issues.push(`Campo obrigatório ausente: ${t.id}.`);
    for (const n of screen.nodes) {
      if (n.block || n.binding || n.slot) issues.push("Cartão não aceita outro executor.");
      if (n.target) {
        if (!t.actions.some(a => n.target === `action_${a}`) || n.text !== actionText(n.target.slice(7))) issues.push("Ação fora do contrato.");
      } else if (n.text && !t.tokens.some(k => n.text === `{{${k}}}`)) issues.push("Texto deve vir do dado nativo.");
      for (const style of [...n.styles, ...n.mobile]) {
        if ((style.property === "display" && style.value === "none") || (style.property === "opacity" && Number(style.value) < 0.5)) issues.push("Campo ou ação não pode ser ocultado.");
      }
    }
    if (t.actions.length && !screen.nodes.some(n => n.target === `action_${t.actions[0]}`)) issues.push("Ação principal ausente.");
  }
  return issues.length ? { ok: false as const, issues } : checked;
}
const BASE_CSS = `.nx-app-free,body{--nu-bg:var(--bg,transparent);--nu-fg:var(--fg,var(--tx,currentColor));--nu-muted:var(--mu,var(--mut,color-mix(in srgb,currentColor 62%,transparent)));--nu-surface:var(--card,var(--sf,transparent));--nu-primary:var(--ac,var(--p,var(--a,var(--nx-accent,currentColor))));--nu-line:var(--bd,var(--ln,color-mix(in srgb,currentColor 16%,transparent)));--nu-on-primary:var(--nx-on-accent,var(--i,#fff));--nu-radius:14px;--nu-gap:12px;--nu-soft:color-mix(in srgb,var(--nu-primary) 12%,var(--nu-surface));--nu-shadow:0 16px 40px -24px var(--nu-fg);}.nx-app-free{color:var(--nu-fg);min-width:0;max-width:100%}.nx-app-free [class^="nxa_"]{min-width:0;overflow-wrap:anywhere}.nx-app-free :is(h1,h2,h3,p){margin:0}.nx-app-free button{min-height:44px;max-width:100%;white-space:normal}.nx-app-free button:focus-visible{outline:2px solid var(--nu-primary);outline-offset:3px}.s .g .c.x-card{display:block}.c.x-card>img{max-width:100%}.it>.nx-app-free,.b.x-card>.nx-app-free,.nx-pc.x-card>.nx-app-free{flex:1 1 auto}.b.x-card{flex:1;min-width:0}div.it.x-card{text-align:left}html body.nx-store .side>.nx-ann{margin-inline:0;flex-basis:100%;max-width:100%}`;

/** Atomic application. Scripts, native data, media and navigation remain authoritative. */
export function applyAppSynthesis(html: string, raw: unknown): string | null {
  const doc = readAppDoc(html); if (!doc || html.includes('id="nx-app-composition"')) return null;
  const checked = validateAppSynthesis(raw, doc); if (!checked.ok) return null;
  const templates: Record<string, string> = {}, css: string[] = [], cards_ = cardTemplates(doc);
  for (const sc of checked.synthesis.screens) {
    if (sc.id === CHROME_ID) { css.push(chromeCss(doc.kind, sc)); continue; }
    const draw = renderSynthesis(sc, () => "", id => `#${id}`);
    const prefix = `nxa_${sc.id}_`;
    // The existing template sanitizer retains classes, not arbitrary data attributes.
    css.push(draw.css.split(`.nu-free[data-nu-screen="${sc.id}"] .nuf-`).join(`.${prefix}`));
    let body = draw.html.replace(/class="nuf-/g, `class="${prefix}`).replace(/<div class="nu-free"[^>]*>/, '<div class="nx-app-free">');
    body = body.replace(/<a class="([^"]+)" href="#action_(book|detail|go|water|check|open|buy|add|pick|view|listen)">([\s\S]*?)<\/a>/g, (_m, cl: string, action: string, text: string) => `<button class="${cl}" data-act="${action}">${text}</button>`);
    if (sc.id !== "hero") body = body.replace(/<(\/?)(h1)\b/g, "<$1h3");
    templates[sc.id] = body;
  }
  let out: string;
  if (doc.kind === "booking") {
    const r = applyBookingShell(html, templates, []);
    if (r.tpl !== cards_.length) return null;
    out = r.html;
  } else if (doc.kind === "tabs") {
    // The shared native adapter retains pictures, highlighted classes and interactive cards.
    const r = applyTabsShell(html, templates, []);
    if (r.tpl !== cards_.length) return null;
    out = r.html;
  } else if (doc.kind !== "modular") {
    const cards: Record<string, string> = {};
    for (const t of cards_) {
      const h = sanitizeAppTemplate(templates[t.id] ?? "", t.tokens, t.actions);
      if (!h || t.required.some(k => !h.includes(`{{${k}}}`)) || t.actions.some(a => !h.includes(`data-act="${a}"`) && a === t.actions[0])) return null;
      cards[t.id] = h;
    }
    out = html.replace("</head>", `<script type="application/json" id="nx-cards">${safeJSON(cards)}</script></head>`);
  } else {
    const cards = sanitizeCards(templates);
    if (Object.keys(cards).length !== cards_.length) return null;
    out = html.replace('<script type="application/json" id="m-data">', `<script type="application/json" id="nx-cards">${safeJSON(cards)}</script><script type="application/json" id="m-data">`);
  }
  const scripts = (h: string) => h.match(/<script(?![^>]*type="application\/json")[^>]*>[\s\S]*?<\/script>/g) ?? [];
  if (JSON.stringify(scripts(out)) !== JSON.stringify(scripts(html))) return null;
  // Runtimes with literal page colours expose no background token; the card receives the page's own colour.
  const dark = doc.kind === "media" || html.includes("nx-dk");
  const bg = doc.kind === "media" ? "#0b0c10" : doc.kind === "store" ? (dark ? "#0d0f14" : "#ffffff") : "";
  const surface = bg ? (dark ? "#14161b" : "#f6f7f9") : "";
  // Legacy !important appearance declarations must not defeat the accepted drawing. Position/display/dimensions and scripts stay untouched.
  out = out.replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (_all, attrs: string, css: string) => `<style${attrs}>${css.replace(/([a-z-]+)\s*:\s*([^;{}]*?)\s*!important/g, (decl, property: string, value: string) => CHROME_PROPS.has(property) ? `${property}:${value}` : decl)}</style>`);
  return out.replace("</head>", `<style id="nx-app-free-style">${BASE_CSS}${bg ? `.nx-app-free,body{--nu-bg:${bg}}body{--nu-surface:${surface}}` : ""}${css.join("")}</style><script type="application/json" id="nx-app-composition">${safeJSON(checked.synthesis)}</script></head>`);
}
const COMPOSITION_RE = /<script type="application\/json" id="nx-app-composition">([\s\S]*?)<\/script>/;
/** The validated composition saved with the document, or null when the app was not composed. */
export function readAppSynthesis(html: string): UniversalSynthesis | null {
  try { return JSON.parse(COMPOSITION_RE.exec(html)?.[1] ?? "null") as UniversalSynthesis | null; } catch { return null; }
}
/** Removes only what the composition added; inline tabbed cards are redrawn from their native markers on the next application. */
export function stripAppSynthesis(html: string): string {
  return html.replace(/<style id="nx-app-free-style">[\s\S]*?<\/style>/, "").replace(COMPOSITION_RE, "").replace(/<script type="application\/json" id="(?:nx-cards|bk-tpl)">[\s\S]*?<\/script>/, "");
}
/** A changed composition passes the same contract as a new one, or the saved document stays as it is. */
export function reapplyAppSynthesis(html: string, raw: unknown): string | null {
  return html.includes('id="nx-app-composition"') ? applyAppSynthesis(stripAppSynthesis(html), raw) : null;
}
