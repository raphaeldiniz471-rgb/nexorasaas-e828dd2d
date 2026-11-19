/**
 * Crítico visual (puro): valida o print recebido e injeta o CSS de polimento devolvido pela IA
 * em <style id="nx-visual-polish">, sempre depois dos demais estilos. Inválido → HTML intacto.
 */
import { sanitizeShellCss } from "../shell";

function balanced(css: string): boolean {
  let d = 0;
  for (const c of css) { if (c === "{") d++; else if (c === "}") d--; if (d < 0 || d > 3) return false; }
  return d === 0 && css.includes("{");
}

export const POLISH_ID = "nx-visual-polish";
export const MAX_SHOT_BYTES = 1_500_000;

export function isValidShot(dataUrl: string): boolean {
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) && dataUrl.length <= MAX_SHOT_BYTES;
}

export function applyPolish(html: string, raw: string | null): { html: string; applied: boolean } {
  if (!raw) return { html, applied: false };
  const css = sanitizeShellCss(raw);
  if (!css.trim() || !balanced(css) || css.length > 6000) return { html, applied: false };
  const clean = html.replace(new RegExp(`<style id="${POLISH_ID}">[\\s\\S]*?</style>`, "g"), "");
  const tag = `<style id="${POLISH_ID}">${css}</style>`;
  return { html: clean.includes("</head>") ? clean.replace("</head>", `${tag}</head>`) : tag + clean, applied: true };
}
