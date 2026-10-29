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

const MAX = 12_000;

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
  h = h.replace(/<nx-slot name="(\w+)">(?:[\s\S]*?<\/nx-slot>)?/g, (_m, n: string) => (seen.has(n) ? "" : (seen.add(n), `<nx-slot name="${n}"></nx-slot>`)));
  h = h.replace(/<\/nx-slot>/g, "");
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

export type ShellOutput = { css: string; layout?: string | null };

/** Injeta a casca depois do CSS nativo (prevalece) e marca o app. Sem CSS válido, devolve o original.
 *  Layout HTML inválido é descartado sozinho — o CSS ainda pode entrar. */
export function applyShell(html: string, raw: string | ShellOutput | null): { html: string; applied: boolean; layout: boolean; reason?: string } {
  const o: ShellOutput | null = typeof raw === "string" ? { css: raw } : raw;
  if (!o?.css) return { html, applied: false, layout: false, reason: "vazio" };
  const css = sanitizeShellCss(o.css);
  const v = validateShellCss(css);
  if (!v.ok || !html.includes("</head>")) return { html, applied: false, layout: false, reason: v.reason ?? "html" };
  const lay = o.layout ? sanitizeShellHtml(o.layout) : "";
  const layOk = !!lay && validateShellHtml(lay).ok;
  const layTag = layOk ? `<script type="application/json" id="nx-layout">${JSON.stringify(lay).replace(/</g, "\\u003c")}</script>` : "";
  const out = html
    .replace("</head>", `<style id="nx-shell">${css}</style></head>`)
    .replace('data-app="modular"', `data-app="modular" data-shell="${layOk ? 2 : 1}"`)
    .replace("<script>", `${layTag}<script>${NEXORA_SDK}`);
  return { html: out, applied: true, layout: layOk };
}
