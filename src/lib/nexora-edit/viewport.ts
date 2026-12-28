/**
 * NEXORA — ESCOPO DE DISPOSITIVO (Edit Engine V52).
 *
 * "arruma o celular" nunca pode mexer no desktop. Aqui detectamos o
 * dispositivo pedido e embrulhamos o CSS na media query correspondente.
 */

export type Viewport = "mobile" | "tablet" | "desktop";

const deburr = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Detecta se o pedido é exclusivo de um dispositivo. */
export function detectViewport(text: string): Viewport | null {
  const f = deburr(text);
  if (/\b(celular|mobile|telefone|smartphone|no cel|tela pequena)\b/.test(f)) return "mobile";
  if (/\b(tablet|ipad)\b/.test(f)) return "tablet";
  if (/\b(desktop|computador|tela grande|notebook)\b/.test(f)) return "desktop";
  return null;
}

/** Embrulha um bloco CSS na media query do dispositivo pedido. */
export function scopeCss(css: string, viewport: Viewport | null | undefined): string {
  if (!css.trim()) return css;
  switch (viewport) {
    case "mobile":
      return `@media (max-width:640px){${css}}`;
    case "tablet":
      return `@media (min-width:641px) and (max-width:1024px){${css}}`;
    case "desktop":
      return `@media (min-width:1025px){${css}}`;
    default:
      return css;
  }
}

/** Rótulo humano do dispositivo (para o resumo no chat). */
export function viewportLabel(v: Viewport | null | undefined): string {
  if (v === "mobile") return " no celular";
  if (v === "tablet") return " no tablet";
  if (v === "desktop") return " no computador";
  return "";
}
