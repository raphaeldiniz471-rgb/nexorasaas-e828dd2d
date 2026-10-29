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

/** Injeta a casca depois do CSS nativo (prevalece) e marca o app. Sem CSS válido, devolve o original. */
export function applyShell(html: string, rawCss: string | null): { html: string; applied: boolean; reason?: string } {
  if (!rawCss) return { html, applied: false, reason: "vazio" };
  const css = sanitizeShellCss(rawCss);
  const v = validateShellCss(css);
  if (!v.ok || !html.includes("</head>")) return { html, applied: false, reason: v.reason ?? "html" };
  const out = html
    .replace("</head>", `<style id="nx-shell">${css}</style></head>`)
    .replace('data-app="modular"', 'data-app="modular" data-shell="1"')
    .replace("<script>", `<script>${NEXORA_SDK}`);
  return { html: out, applied: true };
}
