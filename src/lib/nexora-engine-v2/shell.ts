/**
 * Casca Livre (fase 1): a IA escreve SÓ a aparência (CSS) do app modular; o núcleo
 * (dados, cliques, progresso, login, barra inferior) continua nativo e intocado.
 * Puro: sanitiza, valida e injeta. Qualquer reprovação → app sai com o visual nativo.
 */

/** Seletores permitidos que a IA pode estilizar (contrato visual). */
export const SHELL_SELECTORS = [
  ":root", "body", ".m-app", "#m-main", ".m-top", ".m-hero", ".m-card", ".m-btn", ".m-chip", ".m-days", ".m-dot", ".m-ring",
  ".m-kpis", ".m-list", ".m-task", ".m-ck", ".m-step", ".m-steps", ".m-ses", ".m-timer", ".m-wat", ".m-scale", ".m-sc", ".m-chart",
  ".m-chart2", ".m-hist", ".m-tl", ".m-tags", ".m-jcard", ".m-meta", ".m-now", ".m-today", ".m-cta", ".m-h2", ".m-kick", ".m-mu",
  ".m-nav", ".m-sheet", ".m-onb", ".m-opt", ".m-in", ".m-bar", ".m-back", ".m-subv", ".m-info", ".m-row", ".m-tt",
] as const;

const MAX = 16_000;

/** Remove tudo que possa executar código, carregar recurso externo ou quebrar a ergonomia nativa. */
export function sanitizeShellCss(raw: string): string {
  let css = String(raw ?? "").replace(/```(?:css)?/gi, "").slice(0, MAX);
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  css = css.replace(/<\/?\s*style[^>]*>/gi, "").replace(/</g, "");
  css = css.replace(/@import[^;]*;?/gi, "").replace(/@font-face\s*\{[^}]*\}/gi, "");
  css = css.replace(/url\s*\(\s*(?!["']?data:image\/(?:svg\+xml|png);)[^)]*\)/gi, "none");
  css = css.replace(/expression\s*\(|javascript:|behavio(?:u)?r\s*:|-moz-binding/gi, "");
  // Barra inferior e áreas de toque são blindadas: nada pode escondê-las ou encolhê-las.
  css = css.replace(/(\.m-nav[^{]*)\{([^}]*)\}/g, (_m, sel: string, body: string) =>
    `${sel}{${body.replace(/(?:^|;)\s*(display|visibility|opacity|height|max-height|transform|position|bottom|pointer-events)\s*:[^;]*/gi, "")}}`);
  css = css.replace(/(?:min-)?height\s*:\s*(?:[0-3]?\d)px/gi, (m) => (/min-/i.test(m) ? "min-height:44px" : m));
  return css.trim();
}

/** Aprova só CSS com chaves balanceadas, tamanho útil e ao menos 3 seletores do contrato. */
export function validateShellCss(css: string): { ok: boolean; reason?: string } {
  if (css.length < 200) return { ok: false, reason: "curto" };
  let d = 0;
  for (const c of css) { if (c === "{") d++; else if (c === "}") d--; if (d < 0 || d > 3) return { ok: false, reason: "chaves" }; }
  if (d !== 0) return { ok: false, reason: "chaves" };
  const hits = SHELL_SELECTORS.filter((s) => css.includes(s)).length;
  if (hits < 3) return { ok: false, reason: "contrato" };
  return { ok: true };
}

/** SDK somente leitura: a casca consulta dados e eventos, nunca altera regras. */
export const NEXORA_SDK = `window.NexoraApp=Object.freeze({version:1,data:function(){try{return JSON.parse(document.getElementById("m-data").textContent)}catch(_){return null}},on:function(ev,fn){document.addEventListener("nexora:"+ev,function(e){try{fn(e.detail)}catch(_){}})}});`;

/** Fase 2 — encaixes nativos que a IA posiciona livremente no HTML da tela inicial. */
export const SHELL_SLOTS = ["top", "hero", "days", "prog", "list", "timer"] as const;
const OK_TAGS = new Set(["div", "section", "header", "aside", "article", "h2", "h3", "p", "span", "strong", "em", "small", "b", "i", "ul", "li", "figure", "hr", "br", "nx-slot"]);

/** HTML livre da IA: só tags de layout/texto, só atributos class/aria-*, sem script, eventos, links ou mídia externa. */
export function sanitizeShellHtml(raw: string): string {
  let h = String(raw ?? "").replace(/```(?:html)?/gi, "").slice(0, 8000);
  h = h.replace(/<!--[\s\S]*?-->/g, "");
  h = h.replace(/<(script|style|iframe|object|embed|svg|math|template|form|textarea|select)\b[\s\S]*?<\/\1\s*>/gi, "");
  h = h.replace(/<\/?([a-zA-Z][\w-]*)([^>]*)>/g, (m, tag: string, attrs: string) => {
    const t = tag.toLowerCase();
    if (!OK_TAGS.has(t)) return "";
    if (m.startsWith("</")) return `</${t}>`;
    if (t === "nx-slot") { const n = /name\s*=\s*["']?(\w+)/i.exec(attrs)?.[1] ?? ""; return (SHELL_SLOTS as readonly string[]).includes(n) ? `<nx-slot name="${n}">` : ""; }
    const keep: string[] = [];
    attrs.replace(/\s(class|aria-[a-z]+|role)\s*=\s*("([^"]*)"|'([^']*)')/gi, (_a, k: string, _v, d?: string, s?: string) => {
      const val = (d ?? s ?? "").replace(/[<>"`]/g, "").slice(0, 200);
      if (!/javascript:|expression\(/i.test(val)) keep.push(`${k.toLowerCase()}="${val}"`);
      return "";
    });
    return `<${t}${keep.length ? " " + keep.join(" ") : ""}>`;
  });
  // Cada encaixe aparece no máximo uma vez e sempre vazio (o núcleo preenche).
  const seen = new Set<string>();
  h = h.replace(/<\/nx-slot>/g, "");
  h = h.replace(/<nx-slot name="(\w+)">/g, (_m, n: string) => (seen.has(n) ? "" : (seen.add(n), `<nx-slot name="${n}"></nx-slot>`)));
  return h.trim();
}

/** Aprova o HTML se tiver a lista de tarefas, tags balanceadas e tamanho útil. */
export function validateShellHtml(h: string): { ok: boolean; reason?: string } {
  if (!h.includes('<nx-slot name="list"></nx-slot>')) return { ok: false, reason: "sem-lista" };
  if (h.length < 80) return { ok: false, reason: "curto" };
  const st: string[] = [];
  for (const m of h.matchAll(/<(\/?)([a-z][\w-]*)[^>]*>/g)) {
    const t = m[2]; if (t === "br" || t === "hr") continue;
    if (!m[1]) st.push(t); else if (st.pop() !== t) return { ok: false, reason: "tags" };
  }
  return st.length ? { ok: false, reason: "tags" } : { ok: true };
}

/** Liberação atômica — a IA desenha a anatomia de cada cartão; ações e valores vêm do núcleo. */
export const CARD_KINDS = ["task", "session", "scale", "water", "dose", "journal", "goal"] as const;
export const CARD_TOKENS = ["name", "detail", "status", "value", "check", "done", "scale", "bar", "ring"] as const;
const CARD_TAGS = new Set([...OK_TAGS, "button"].filter((t) => t !== "nx-slot"));
const NEED: Record<string, string> = { task: 'data-act="check"', dose: 'data-act="check"', water: 'data-act="water"', scale: "{{scale}}", session: 'data-act="open"', journal: 'data-act="open"', goal: 'data-act="open"' };

/** Cartão livre: tags de layout/texto + button, atributos class/aria/role e data-act (open|check|water); só tokens do contrato. */
export function sanitizeCardHtml(raw: string): string {
  let h = String(raw ?? "").replace(/```(?:html)?/gi, "").slice(0, 1800).replace(/<!--[\s\S]*?-->/g, "");
  h = h.replace(/<(script|style|iframe|object|embed|svg|math|template|form|textarea|select)\b[\s\S]*?<\/\1\s*>/gi, "");
  h = h.replace(/<\/?([a-zA-Z][\w-]*)([^>]*)>/g, (m, tag: string, attrs: string) => {
    const t = tag.toLowerCase();
    if (!CARD_TAGS.has(t)) return "";
    if (m.startsWith("</")) return `</${t}>`;
    const keep: string[] = [];
    attrs.replace(/\s(class|aria-[a-z]+|role|data-act)\s*=\s*("([^"]*)"|'([^']*)')/gi, (_a, k: string, _v, d?: string, s?: string) => {
      const key = k.toLowerCase(), val = (d ?? s ?? "").replace(/[<>"`{}]/g, "").slice(0, 160);
      if (key === "data-act") { if (t === "button" && /^(open|check|water)$/.test(val)) keep.push(`data-act="${val}"`); }
      else if (!/javascript:|expression\(/i.test(val)) keep.push(`${key}="${val}"`);
      return "";
    });
    if (t === "button" && !keep.some((x) => x.startsWith("data-act"))) keep.push('data-act="open"');
    return `<${t}${keep.length ? " " + keep.join(" ") : ""}>`;
  });
  h = h.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, n: string) => ((CARD_TOKENS as readonly string[]).includes(n) ? `\u0001${n}\u0002` : ""));
  return h.replace(/[{}]/g, "").replace(/\u0001(\w+)\u0002/g, "{{$1}}").replace(/[\u0003\u0004]/g, (c) => (opt.svg ? c : "")).trim();
}

/** Aprova o cartão se tiver nome, a ação obrigatória do tipo e tags balanceadas. */
export function validateCardHtml(kind: string, h: string): boolean {
  if (!h.includes("{{name}}") || !NEED[kind] || !h.includes(NEED[kind])) return false;
  const st: string[] = [];
  for (const m of h.matchAll(/<(\/?)([a-z][\w-]*)[^>]*>/g)) {
    const t = m[2]; if (t === "br" || t === "hr") continue;
    if (!m[1]) st.push(t); else if (st.pop() !== t) return false;
  }
  return !st.length && !/<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/.test(h);
}

export function sanitizeCards(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const k of CARD_KINDS) { const c = sanitizeCardHtml(String((raw as Record<string, unknown>)[k] ?? "")); if (c && validateCardHtml(k, c)) out[k] = c; }
  return out;
}

export type ShellOutput = { css: string; layout?: string | null; cards?: Record<string, string> | null };

/** Injeta a casca depois do CSS nativo (prevalece) e marca o app. Sem CSS válido, devolve o original.
 *  Layout HTML inválido é descartado sozinho — o CSS ainda pode entrar. */
export function applyShell(html: string, raw: string | ShellOutput | null): { html: string; applied: boolean; layout: boolean; cards?: number; reason?: string } {
  const o: ShellOutput | null = typeof raw === "string" ? { css: raw } : raw;
  if (!o?.css) return { html, applied: false, layout: false, reason: "vazio" };
  const css = sanitizeShellCss(o.css);
  const v = validateShellCss(css);
  if (!v.ok || !html.includes("</head>")) return { html, applied: false, layout: false, reason: v.reason ?? "html" };
  const lay = o.layout ? sanitizeShellHtml(o.layout) : "";
  const layOk = !!lay && validateShellHtml(lay).ok;
  const layTag = layOk ? `<script type="application/json" id="nx-layout">${JSON.stringify(lay).replace(/</g, "\\u003c")}</script>` : "";
  const cards = sanitizeCards(o.cards);
  const nCards = Object.keys(cards).length;
  const cardTag = nCards ? `<script type="application/json" id="nx-cards">${JSON.stringify(cards).replace(/</g, "\\u003c")}</script>` : "";
  const out = html
    .replace("</head>", `<style id="nx-shell">${css}.m-scale{display:flex;flex-wrap:wrap;gap:6px}.m-sc{min-width:36px;min-height:40px;flex:1 0 36px}</style></head>`)
    .replace('data-app="modular"', `data-app="modular" data-shell="${layOk ? 2 : 1}"`)
    .replace("<script>", `${layTag}${cardTag}<script>${NEXORA_SDK}`);
  return { html: out, applied: true, layout: layOk, cards: nCards };
}

/** Casca Universal: classes reais do HTML gerado viram o contrato visual (qualquer tipo de app). */
export function collectSelectors(html: string, max = 70): string[] {
  const css = (html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) ?? []).join(" ");
  const seen = new Map<string, number>();
  for (const m of css.matchAll(/\.([a-zA-Z][\w-]{0,30})/g)) seen.set(m[1], (seen.get(m[1]) ?? 0) + 1);
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([c]) => "." + c);
}

/** Aplica só CSS da IA sobre qualquer app nativo; navegação (qualquer seletor com "nav") é blindada. */
export function applyThemeCss(html: string, raw: string | null, selectors: string[]): { html: string; applied: boolean; reason?: string } {
  if (!raw || !html.includes("</head>")) return { html, applied: false, reason: "vazio" };
  let css = sanitizeShellCss(raw);
  css = css.replace(/([^{}]*nav[^{}]*)\{([^}]*)\}/gi, (_m, sel: string, body: string) =>
    `${sel}{${body.replace(/(?:^|;)\s*(display|visibility|opacity|height|max-height|transform|position|bottom|pointer-events)\s*:[^;]*/gi, "")}}`);
  if (css.length < 200) return { html, applied: false, reason: "curto" };
  let d = 0;
  for (const c of css) { if (c === "{") d++; else if (c === "}") d--; if (d < 0 || d > 3) return { html, applied: false, reason: "chaves" }; }
  if (d !== 0) return { html, applied: false, reason: "chaves" };
  if (selectors.filter((s) => css.includes(s)).length < 3) return { html, applied: false, reason: "contrato" };
  const at = html.lastIndexOf("</head>");
  return { html: html.slice(0, at) + `<style id="nx-shell">${css}</style>` + html.slice(at), applied: true };
}

/** Agendamento: a IA desenha o HTML do topo e dos cartões de serviço/profissional; cliques e dados são nativos. */
export const BOOKING_TPL = {
  hero: { tokens: ["brand", "tagline", "hours"], acts: ["book"], need: ["{{brand}}", 'data-act="book"'] },
  service: { tokens: ["name", "price", "minutes", "category"], acts: ["book", "detail"], need: ["{{name}}", "{{price}}", "data-act="] },
  staff: { tokens: ["name", "role", "initials"], acts: [], need: ["{{name}}"] },
} as const;

const SVG_TAGS = new Set(["svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "defs", "lineargradient", "radialgradient", "stop", "text", "tspan", "title"]);
const SVG_ATTRS = /^(class|viewbox|width|height|d|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|points|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-dasharray|stroke-dashoffset|opacity|fill-opacity|stroke-opacity|offset|stop-color|stop-opacity|gradientunits|gradienttransform|transform|preserveaspectratio|text-anchor|font-size|font-weight|id|aria-hidden|role)$/;
/** SVG decorativo desenhado pela IA: só formas/gradientes, sem script, eventos, href ou url externa. */
export function sanitizeSvg(raw: string): string {
  const out = raw.replace(/<(script|style|foreignobject|iframe|a|use|image)\b[\s\S]*?<\/\1\s*>/gi, "").replace(/<\/?([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g, (m, tag: string, attrs: string, self: string) => {
    const t = tag.toLowerCase();
    if (!SVG_TAGS.has(t)) return "";
    if (m.startsWith("</")) return `</${tag}>`;
    const keep: string[] = [];
    attrs.replace(/\s([a-zA-Z][\w-]*)\s*=\s*("([^"]*)"|'([^']*)')/g, (_a, k: string, _v, d?: string, q?: string) => {
      const v = (d ?? q ?? "").replace(/[<>"`{}]/g, "").slice(0, 2000);
      if (SVG_ATTRS.test(k.toLowerCase()) && !/javascript:|expression\(|url\((?!#)/i.test(v)) keep.push(`${k}="${v}"`);
      return "";
    });
    return `<${tag}${keep.length ? " " + keep.join(" ") : ""}${self ? "/" : ""}>`;
  });
  return /^<svg[\s>]/i.test(out) ? out : "";
}

function sanitizeTpl(raw: string, tokens: readonly string[], acts: readonly string[], opt: { max?: number; svg?: string[] } = {}): string {
  let h = String(raw ?? "").replace(/```(?:html)?/gi, "").slice(0, opt.max ?? 2400).replace(/<!--[\s\S]*?-->/g, "");
  if (opt.svg) h = h.replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, (m) => { const v = sanitizeSvg(m); if (!v) return ""; opt.svg!.push(v); return `\u0003${opt.svg!.length - 1}\u0004`; });
  h = h.replace(/<(script|style|iframe|object|embed|svg|math|template|form|textarea|select)\b[\s\S]*?<\/\1\s*>/gi, "");
  h = h.replace(/<\/?([a-zA-Z][\w-]*)([^>]*)>/g, (m, tag: string, attrs: string) => {
    const t = tag.toLowerCase();
    if (!CARD_TAGS.has(t)) return "";
    if (m.startsWith("</")) return `</${t}>`;
    const keep: string[] = [];
    attrs.replace(/\s(class|aria-[a-z]+|role|data-act)\s*=\s*("([^"]*)"|'([^']*)')/gi, (_a, k: string, _v, d?: string, s?: string) => {
      const key = k.toLowerCase(), val = (d ?? s ?? "").replace(/[<>"`{}]/g, "").slice(0, 160);
      if (key === "data-act") { if (t === "button" && acts.includes(val)) keep.push(`data-act="${val}"`); }
      else if (!/javascript:|expression\(/i.test(val)) keep.push(`${key}="${val}"`);
      return "";
    });
    if (t === "button" && !keep.some((x) => x.startsWith("data-act"))) return acts.length ? `<button data-act="${acts[0]}">` : "<span>";
    return `<${t}${keep.length ? " " + keep.join(" ") : ""}>`;
  });
  if (!acts.length) h = h.replace(/<\/button>/g, "</span>");
  h = h.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, n: string) => (tokens.includes(n) ? `\u0001${n}\u0002` : ""));
  return h.replace(/[{}]/g, "").replace(/\u0001(\w+)\u0002/g, "{{$1}}").trim();
}

function balanced(h: string): boolean {
  const st: string[] = [];
  for (const m of h.matchAll(/<(\/?)([a-z][\w-]*)[^>]*>/g)) {
    const t = m[2]; if (t === "br" || t === "hr") continue;
    if (!m[1]) st.push(t); else if (st.pop() !== t) return false;
  }
  return !st.length && !/<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/.test(h);
}

export function sanitizeBookingTemplates(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, c] of Object.entries(BOOKING_TPL)) {
    const h = sanitizeTpl(String((raw as Record<string, unknown>)[k] ?? ""), c.tokens, c.acts);
    // Rótulos das ações são do núcleo: a IA não renomeia "Excluir" para algo enganoso.
    const lab: Record<string, string> = { edit: "Editar", del: "Excluir" };
    const h2 = k === "rec" ? h.replace(/<button data-act="(edit|del)">[\s\S]*?<\/button>/g, (_m, a: string) => `<button data-act="${a}">${lab[a]}</button>`) : h;
    if (h2 && c.need.every((n) => h2.includes(n)) && balanced(h2)) out[k] = h2;
  }
  return out;
}

/** CSS (Casca Universal) + telas livres do agendamento; telas inválidas caem sozinhas no molde nativo. */
export function applyBookingShell(html: string, o: { css?: string | null; hero?: string; service?: string; staff?: string } | null, selectors: string[]): { html: string; applied: boolean; tpl: number; reason?: string } {
  if (!o) return { html, applied: false, tpl: 0, reason: "vazio" };
  const t = applyThemeCss(html, o.css ?? null, selectors);
  const tpl = sanitizeBookingTemplates(o);
  const n = Object.keys(tpl).length;
  let out = t.html;
  if (n && out.includes('<script type="application/json" id="bk-data">')) out = out.replace('<script type="application/json" id="bk-data">', `<script type="application/json" id="bk-tpl">${JSON.stringify(tpl).replace(/</g, "\\u003c")}</script><script type="application/json" id="bk-data">`);
  else if (n) return { html: t.html, applied: t.applied, tpl: 0, reason: t.reason };
  return { html: out, applied: t.applied || n > 0, tpl: n, reason: t.reason };
}

/** Apps com abas declaradas: a IA desenha topo e cartões (item com preço / informação); dados e ação vêm dos marcadores nativos. */
export const TABS_TPL = {
  head: { tokens: ["brand"], acts: [], need: ["{{brand}}"] },
  item: { tokens: ["name", "detail", "price", "label"], acts: ["go"], need: ["{{name}}", "{{price}}", 'data-act="go"'] },
  info: { tokens: ["text"], acts: [], need: ["{{text}}"] },
} as const;
const TAB_LABEL: Record<string, string> = { reserve: "Reservar", order: "Adicionar", plan: "Assinar" };

export function applyTabsShell(html: string, o: { css?: string | null; head?: string; item?: string; info?: string } | null, selectors: string[]): { html: string; applied: boolean; tpl: number; reason?: string } {
  if (!o) return { html, applied: false, tpl: 0, reason: "vazio" };
  const tpl: Record<string, string> = {};
  for (const [k, c] of Object.entries(TABS_TPL)) {
    const h = sanitizeTpl(String((o as Record<string, unknown>)[k] ?? ""), c.tokens, c.acts);
    if (h && c.need.every((n) => h.includes(n)) && balanced(h)) tpl[k] = h;
  }
  let out = applyThemeCss(html, o.css ?? null, selectors).html;
  const attr = (s: string, k: string) => s.match(new RegExp(`data-${k}="([^"]*)"`))?.[1] ?? "";
  const fill = (t: string, m: Record<string, string>) => t.replace(/\{\{(\w+)\}\}/g, (_x, n: string) => m[n] ?? "");
  if (tpl.item) out = out.replace(/<article class="c" data-k="item"([^>]*)>[\s\S]*?<\/article>/g, (_m, a: string) => {
    const act = attr(a, "a"), n = attr(a, "n"), p = attr(a, "p");
    if (!TAB_LABEL[act]) return _m;
    return `<article class="c x-card" data-k="item"${a}>${fill(tpl.item, { name: n, detail: attr(a, "d"), price: p, label: attr(a, "l") || TAB_LABEL[act] }).replace(/data-act="go"/g, `data-act="${act}" data-item="${n}" data-price="${p}"`)}</article>`;
  });
  if (tpl.info) out = out.replace(/<article class="c" data-k="info"([^>]*)>[\s\S]*?<\/article>/g, (_m, a: string) => `<article class="c x-card" data-k="info"${a}>${fill(tpl.info, { text: attr(a, "d") })}</article>`);
  // Hero da IA vive só na aba Início; o topo fino continua em todas as abas.
  // Topo da IA não é mais inserido: repetia o nome da marca. Saudação + capa nativas abrem a tela.
  delete tpl.head;
  // Topo blindado: a IA não pode transformá-lo em cartão extra (fundo, losango, botões soltos).
  if (out.includes('data-app="tabbed"')) out = out.replace("</head>", `<style id="nx-head-lock">header{display:block!important;position:sticky!important;top:0!important;margin:0!important;border-radius:0!important;min-height:0!important;height:auto!important;padding:12px 18px!important;box-shadow:none!important;border:0!important;border-bottom:1px solid var(--bd)!important;background:color-mix(in srgb,var(--bg) 72%,transparent)!important;color:var(--tx)!important;font-size:16px!important;transform:none!important}header::before{transform:none!important;width:10px!important;height:10px!important;border-radius:3px!important}header::after{display:none!important;content:none!important}header>*:not(b):not(span):not(strong){display:none!important}</style></head>`);
  // Tema claro pedido no prompt: trava as cores de fundo depois do CSS da IA.
  if (out.includes('data-theme="light"')) out = out.replace("</head>", `<style id="nx-light-lock">:root{--bg:#ffffff!important;--sf:#f8fafc!important;--tx:#0f172a!important;--mu:#64748b!important;--bd:rgba(15,23,42,.08)!important}html,body{background-color:#ffffff!important;color:#0f172a!important}header,.m-nav{background:rgba(255,255,255,.86)!important;color:#0f172a!important}.s:not(.k-home) .g,.c,.x-card{background-color:#f8fafc!important;color:#0f172a!important}.m-nav button{color:#64748b!important}.m-nav button.nx-cur{color:var(--p)!important}</style></head>`);
  const n = Object.keys(tpl).length;
  return { html: out, applied: out !== html, tpl: n };
}

/** SaaS: a IA desenha topo, cartão de indicador, cartão do Kanban e cartão de plano; dados, banco e cliques continuam nativos. */
export const SAAS_TPL = {
  head: { tokens: ["brand", "view", "user"], acts: [], need: ["{{view}}"] },
  nav: { tokens: ["icon", "label", "badge"], acts: [], need: ["{{icon}}", "{{label}}"] },
  rec: { tokens: ["initials", "title", "subtitle", "status", "meta"], acts: ["edit", "del"], need: ["{{initials}}", "{{title}}", "{{status}}", 'data-act="edit"', 'data-act="del"'] },
  kpi: { tokens: ["title", "value", "meta"], acts: ["open"], need: ["{{title}}", "{{value}}", 'data-act="open"'] },
  kcard: { tokens: ["title", "meta"], acts: ["prev", "next", "edit"], need: ["{{title}}", 'data-act="edit"'] },
  plan: { tokens: ["name", "price", "features", "action"], acts: ["plan"], need: ["{{name}}", "{{price}}", 'data-act="plan"'] },
  ehead: { tokens: ["icon", "title", "count"], acts: ["new"], need: ["{{title}}"] },
  eform: { tokens: ["title", "fields", "error"], acts: ["save", "cancel"], need: ["{{fields}}", 'data-act="save"'] },
  empty: { tokens: ["text"], acts: [], need: ["{{text}}"] },
  dash: { tokens: ["kpis", "chart_main", "chart_split", "feed", "quick_actions"], acts: [], need: [] },
  auth: { tokens: ["logo", "brand", "title", "sub", "form", "demo"], acts: [], need: ["{{title}}", "{{form}}"] },
} as const;

export function sanitizeSaasTemplates(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, c] of Object.entries(SAAS_TPL)) {
    // Painel: a IA tem liberdade total de composição (HTML longo + SVG decorativo próprio).
    const svg: string[] = [];
    const h = sanitizeTpl(String((raw as Record<string, unknown>)[k] ?? ""), c.tokens, c.acts, k === "dash" ? { max: 14000, svg } : {});
    if (h && c.need.every((n) => h.includes(n)) && balanced(h)) out[k] = h.replace(/\u0003(\d+)\u0004/g, (_m, i: string) => svg[+i] ?? "");
  }
  return out;
}

/** Conserta variáveis CSS escritas sem var() (ex.: "background:--bg"), que o navegador descartaria. */
export function repairCssVars(css: string | null): string | null {
  if (!css) return css;
  return css.replace(/([:\s,(])--([a-zA-Z][\w-]*)(?=[\s;,)}!])/g, "$1var(--$2)").replace(/var\(var\((--[\w-]+)\)\)/g, "var($1)");
}

const SAAS_SKELETON_RE = /(<div class="app" data-app="saas">)(<nav id="nx-side"[^>]*><\/nav>)(<main id="nx-main"><\/main>)<\/div>/;
/** Moldura completa desenhada pela IA: só tags de layout/texto, exatamente um {{nav}} e um {{main}}. */
export function sanitizeSaasFrame(raw: unknown): string | null {
  const h = sanitizeTpl(String(raw ?? ""), ["nav", "main", "brand"], []);
  if (!h || h.split("{{nav}}").length !== 2 || h.split("{{main}}").length !== 2 || !balanced(h)) return null;
  return h;
}

const SAAS_DATA_RE = /(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/;
export function applySaasShell(html: string, o: { css?: string | null; head?: string; nav?: string; kpi?: string; rec?: string; kcard?: string; plan?: string; auth?: string; ehead?: string; eform?: string; empty?: string; dash?: string; frame?: string; icons?: Record<string, string> } | null, selectors: string[]): { html: string; applied: boolean; tpl: number; reason?: string } {
  if (!o || !/data-app="saas"/.test(html)) return { html, applied: false, tpl: 0, reason: "vazio" };
  // Contrato do SaaS: classes reais do runtime + superfícies que a própria IA desenha.
  const sel = [...new Set([...selectors, ".side", ".app", ".card", ".nx-nv", ".nx-recs", ".nx-kb", ".nx-dg", ".x-top", ".x-kpiw", ".x-recw", ".x-plan", ".x-authw", ".x-eheadw", ".x-formw", ".x-emptyw", ".x-dashw", ".nx-chart", ".nx-area", ".nx-donut", ".nx-qa", ".nx-auth", "body", ":root"])];
  const t = applyThemeCss(html, repairCssVars(o.css ?? null), sel);
  const tpl = sanitizeSaasTemplates(o);
  const n = Object.keys(tpl).length;
  const m = t.html.match(SAAS_DATA_RE);
  if (!n || !m) return { html: t.html, applied: t.applied, tpl: 0, reason: t.reason };
  let d: Record<string, unknown>;
  try { d = JSON.parse(m[2]); } catch { return { html: t.html, applied: t.applied, tpl: 0, reason: "dados" }; }
  const icons = o.icons && typeof o.icons === "object" ? o.icons : {};
  // Moldura da IA: ela decide o layout da página inteira (menu ao lado, no topo, embaixo...); o núcleo só encaixa menu e conteúdo.
  const frame = sanitizeSaasFrame(o.frame);
  if (frame) t.html = t.html.replace(SAAS_SKELETON_RE, (_m, open: string, nav: string, main: string) => open.replace('class="app"', 'class="app nx-framed"') + frame.replace("{{nav}}", nav).replace("{{main}}", main).replace(/\{\{brand\}\}/g, "") + "</div>");
  const json = JSON.stringify({ ...d, shell: { ...tpl, icons } }).replace(/</g, "\\u003c");
  // Estrutura blindada depois do CSS da IA: grade do app, menu no celular e topo compacto nunca quebram.
  // Trava mínima e só funcional (menu sempre acessível no celular); layout, cores e tipografia são da IA.
  const lock = `<style id="nx-saas-lock">.app.nx-framed{display:block;grid-template-columns:none}@media(min-width:900px){.nx-framed :is(div,section,aside,header,article):has(#nx-side):has(#nx-main):not(:has(:is(div,section,aside,header,article):has(#nx-side):has(#nx-main))){display:grid!important;grid-template-columns:auto minmax(0,1fr)!important;grid-template-areas:none!important;grid-template-rows:auto!important;align-items:start;gap:0}.nx-framed :is(div,section,aside,header,article):has(#nx-side):has(#nx-main):not(:has(:is(div,section,aside,header,article):has(#nx-side):has(#nx-main)))>*{grid-column:2!important;grid-row:auto!important;min-width:0}.nx-framed :is(div,section,aside,header,article):has(#nx-side):has(#nx-main):not(:has(:is(div,section,aside,header,article):has(#nx-side):has(#nx-main)))>:has(#nx-side){grid-column:1!important;grid-row:1/span 9!important;min-height:100vh}.nx-framed #nx-side{position:sticky;top:0;max-height:100vh;overflow-y:auto}}.nx-framed :is(header,div,section):empty{display:none}.x-dashw>*{display:flex!important;flex-direction:column;gap:20px}.x-dashw :has(>.x-side-panel),.x-dashw :has(>article):has(>aside){display:grid!important;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:20px;align-items:start}.x-dashw .x-side-panel{display:flex;flex-direction:column;gap:20px;min-width:0}@media(max-width:820px){.x-dashw :has(>.x-side-panel),.x-dashw :has(>article):has(>aside){grid-template-columns:1fr}}.side{visibility:visible!important;opacity:1!important}.side .nx-burger{display:grid!important;place-items:center;min-width:44px;min-height:44px;cursor:pointer}@media(min-width:900px){.side .nx-burger{display:none!important}}@media(max-width:899px){.side:not(.open)>button.nx-nv{display:none!important}.side.open{position:fixed!important;inset:0 auto 0 0;width:min(280px,82vw)!important;height:100vh!important;z-index:60;overflow-y:auto;flex-direction:column!important}.side.open>button.nx-nv{display:flex!important}}</style>`;
  const out = t.html.replace(SAAS_DATA_RE, (_a, a: string, _b, c: string) => a + json + c);
  const at = out.lastIndexOf("</head>");
  return { html: out.slice(0, at) + lock + out.slice(at), applied: true, tpl: n, reason: t.reason };
}
