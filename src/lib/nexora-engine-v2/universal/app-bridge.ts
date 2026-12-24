/** Free card geometry over the existing booking/tab executors; no second action runtime. */
import { buildUniversalIR } from "../ir/builder";
import { applyBookingShell, applyTabsShell, CARD_KINDS, CARD_TOKENS, sanitizeCards } from "../shell";
import { renderSynthesis, validateSynthesis, type UniversalSynthesis } from "./synthesis";
import { safeJSON } from "./content";

export type AppTemplate = { id: string; tokens: readonly string[]; required: readonly string[]; actions: readonly string[]; title: string };
export type AppDoc = { kind: "booking" | "tabs" | "modular"; templates: AppTemplate[] };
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
export const actionText = (action: string) => ({ go: "{{label}}", detail: "Ver detalhes", book: "Agendar", water: "Adicionar 250 ml", check: "{{check}}", open: "Abrir" })[action as "go" | "detail" | "book" | "water" | "check" | "open"];
export function readAppDoc(html: string): AppDoc | null {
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
const BASE_CSS = `.nx-app-free{--nu-bg:var(--bg);--nu-fg:var(--fg,var(--tx));--nu-muted:var(--mu);--nu-surface:var(--card,var(--sf));--nu-primary:var(--ac,var(--p));--nu-line:var(--bd);--nu-soft:color-mix(in srgb,var(--nu-primary) 12%,var(--nu-surface));--nu-shadow:0 16px 40px -24px var(--nu-fg);color:var(--nu-fg);min-width:0;max-width:100%}.nx-app-free [class^="nxa_"]{min-width:0;overflow-wrap:anywhere}.nx-app-free :is(h1,h2,h3,p){margin:0}.nx-app-free button{min-height:44px;max-width:100%;white-space:normal}.nx-app-free button:focus-visible{outline:2px solid var(--nu-primary);outline-offset:3px}`;

/** Atomic application. Scripts, native data, media and navigation remain authoritative. */
export function applyAppSynthesis(html: string, raw: unknown): string | null {
  const doc = readAppDoc(html); if (!doc || html.includes('id="nx-app-composition"')) return null;
  const checked = validateAppSynthesis(raw, doc); if (!checked.ok) return null;
  const templates: Record<string, string> = {}, css: string[] = [];
  for (const sc of checked.synthesis.screens) {
    const draw = renderSynthesis(sc, () => "", id => `#${id}`);
    const prefix = `nxa_${sc.id}_`;
    // The existing template sanitizer retains classes, not arbitrary data attributes.
    css.push(draw.css.split(`.nu-free[data-nu-screen="${sc.id}"] .nuf-`).join(`.${prefix}`));
    let body = draw.html.replace(/class="nuf-/g, `class="${prefix}`).replace(/<div class="nu-free"[^>]*>/, '<div class="nx-app-free">');
    body = body.replace(/<a class="([^"]+)" href="#action_(book|detail|go|water|check|open)">([\s\S]*?)<\/a>/g, (_m, cl: string, action: string, text: string) => `<button class="${cl}" data-act="${action}">${text}</button>`);
    if (sc.id !== "hero") body = body.replace(/<(\/?)(h1)\b/g, "<$1h3");
    templates[sc.id] = body;
  }
  let out: string;
  if (doc.kind === "booking") {
    const r = applyBookingShell(html, templates, []);
    if (r.tpl !== doc.templates.length) return null;
    out = r.html;
  } else if (doc.kind === "tabs") {
    // Native pictures belong to the item, not to the model's card specimen.
    const pictures = new Map([...html.matchAll(/<article class="c" data-k="item"([^>]*)>([\s\S]*?)<\/article>/g)].map(m => [m[1]!, (m[2]!.match(/<img\b[^>]*>/g) ?? []).join("")]));
    const r = applyTabsShell(html, templates, []);
    if (r.tpl !== doc.templates.length) return null;
    out = r.html.replace(/(<article class="c x-card" data-k="item"([^>]*)>)/g, (_m, open: string, attrs: string) => open + (pictures.get(attrs) ?? ""));
  } else {
    const cards = sanitizeCards(templates);
    if (Object.keys(cards).length !== doc.templates.length) return null;
    out = html.replace('<script type="application/json" id="m-data">', `<script type="application/json" id="nx-cards">${safeJSON(cards)}</script><script type="application/json" id="m-data">`);
  }
  const scripts = (h: string) => h.match(/<script(?![^>]*type="application\/json")[^>]*>[\s\S]*?<\/script>/g) ?? [];
  if (JSON.stringify(scripts(out)) !== JSON.stringify(scripts(html))) return null;
  return out.replace("</head>", `<style id="nx-app-free-style">${BASE_CSS}${css.join("")}</style><script type="application/json" id="nx-app-composition">${safeJSON(checked.synthesis)}</script></head>`);
}