// NEXORA DESIGN SYSTEM — resolução central de paleta.
// USER COLOR INTENT → COLOR RESOLUTION → SEMANTIC TOKENS → SITE STATE → RENDERER → CANONICAL CSS.
// Puro (sem IO). OKLCH para derivação perceptual; WCAG 2.x para conformidade.

export type ThemeMode = "light" | "dark";

export type SemanticPalette = {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  primaryForeground: string;
  accent: string;
  text: string;
  textMuted: string;
  border: string;
  interactiveHover: string;
  /** Scrim para texto sobre imagem (gradiente) e cor do texto sobre ele. */
  scrim: string;
  onImage: string;
};

export type PaletteSource = "user" | "project" | "persisted" | "ai" | "niche" | "default";

/* ---------------- conversões ---------------- */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function normHex(h: string): string {
  const v = String(h || "").trim().replace("#", "");
  const full = v.length === 3 ? v.split("").map((c) => c + c).join("") : v.slice(0, 6);
  return /^[0-9a-f]{6}$/i.test(full) ? `#${full.toUpperCase()}` : "#000000";
}
export const isHex = (h: unknown): h is string => typeof h === "string" && /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h.trim());

function hexToRgb(hex: string): [number, number, number] {
  const v = normHex(hex).slice(1);
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as [number, number, number];
}
function rgbToHex([r, g, b]: [number, number, number]): string {
  const c = (n: number) => Math.round(clamp(n) * 255).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export type Oklch = { l: number; c: number; h: number };

export function hexToOklch(hex: string): Oklch {
  const [r, g, b] = hexToRgb(hex).map(toLin) as [number, number, number];
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

function oklchToRgbRaw({ l, c, h }: Oklch): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const A = c * Math.cos(hr), B = c * Math.sin(hr);
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    fromLin(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
    fromLin(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
    fromLin(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_),
  ];
}

/** OKLCH → hex com mapeamento de gamut por redução de croma (preserva L e H). */
export function oklchToHex(o: Oklch): string {
  let c = Math.max(0, o.c);
  for (let i = 0; i < 30; i++) {
    const rgb = oklchToRgbRaw({ l: clamp(o.l), c, h: o.h });
    if (rgb.every((v) => v >= -0.001 && v <= 1.001)) return rgbToHex(rgb);
    c *= 0.9;
  }
  return rgbToHex(oklchToRgbRaw({ l: clamp(o.l), c: 0, h: o.h }));
}

/* ---------------- WCAG 2.x ---------------- */

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLin) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Ajusta a luminosidade (OKLCH L) de `fg` até atingir `min` contra `bg`. */
export function ensureContrast(fg: string, bg: string, min = 4.5): string {
  if (contrastRatio(fg, bg) >= min) return normHex(fg);
  const o = hexToOklch(fg);
  // Afasta o fg do bg na direção em que já está; se não bastar, tenta a oposta.
  const lighter = relativeLuminance(fg) >= relativeLuminance(bg);
  for (const dir of lighter ? [1, -1] : [-1, 1]) {
    for (let i = 1; i <= 50; i++) {
      const cand = oklchToHex({ ...o, l: clamp(o.l + dir * 0.02 * i) });
      if (contrastRatio(cand, bg) >= min) return cand;
    }
  }
  return contrastRatio("#FFFFFF", bg) >= contrastRatio("#000000", bg) ? "#FFFFFF" : "#000000";
}

/** Melhor cor de texto sobre `bg` (claro ou escuro tingido), garantindo `min`. */
export function foregroundOn(bg: string, hue: number, min = 4.5): string {
  const light = oklchToHex({ l: 0.985, c: 0.01, h: hue });
  const dark = oklchToHex({ l: 0.18, c: 0.02, h: hue });
  const best = contrastRatio(light, bg) >= contrastRatio(dark, bg) ? light : dark;
  return ensureContrast(best, bg, min);
}

/* ---------------- geração sistemática ---------------- */

export type PaletteOptions = { accent?: string | null; background?: string | null; minimal?: boolean };

export function buildSemanticPalette(primaryIn: string, mode: ThemeMode, opts: PaletteOptions = {}): SemanticPalette {
  const p = hexToOklch(normHex(primaryIn));
  const H = p.h;
  const tint = Math.min(p.c, 0.2);
  const dark = mode === "dark";

  const bg = opts.background && isHex(opts.background)
    ? normHex(opts.background)
    : oklchToHex(dark ? { l: 0.17, c: tint * 0.12, h: H } : { l: 0.985, c: opts.minimal ? 0 : tint * 0.05, h: H });
  const bgO = hexToOklch(bg);
  const step = (dl: number, cMul: number) => oklchToHex({ l: clamp(bgO.l + (dark ? dl : -dl)), c: Math.max(bgO.c, tint * cMul), h: H });
  const surface = step(0.045, opts.minimal ? 0 : 0.08);
  const surfaceElevated = dark ? step(0.09, 0.1) : oklchToHex({ l: 1, c: 0, h: H });

  const text = ensureContrast(oklchToHex({ l: dark ? 0.96 : 0.2, c: Math.min(tint * 0.15, 0.025), h: H }), surface, 7);
  let textMuted = oklchToHex({ l: dark ? 0.76 : 0.45, c: Math.min(tint * 0.2, 0.035), h: H });
  textMuted = ensureContrast(ensureContrast(textMuted, surface, 4.5), bg, 4.5);
  const border = oklchToHex({ l: clamp(bgO.l + (dark ? 0.14 : -0.12)), c: Math.min(tint * 0.15, 0.03), h: H });

  // Primária: preserva a cor do usuário; só ajusta L se não for distinguível (3:1) do fundo.
  let primary = ensureContrast(normHex(primaryIn), bg, 3);
  let primaryForeground = foregroundOn(primary, H, 4.5);
  if (contrastRatio(primaryForeground, primary) < 4.5) {
    primary = ensureContrast(primary, primaryForeground, 4.5);
  }
  const po = hexToOklch(primary);
  // Hover se afasta do texto do botão: o contraste só aumenta.
  const fgLighter = relativeLuminance(primaryForeground) > relativeLuminance(primary);
  const interactiveHover = oklchToHex({ ...po, l: clamp(po.l + (fgLighter ? -0.07 : 0.07)) });
  if (contrastRatio(primaryForeground, interactiveHover) < 4.5) primaryForeground = foregroundOn(interactiveHover, H, 4.5);

  const accentSeed = opts.accent && isHex(opts.accent) ? normHex(opts.accent) : oklchToHex({ l: po.l, c: po.c * 0.9, h: (H + 35) % 360 });
  const accent = ensureContrast(accentSeed, bg, 3);

  // Scrim: alfa mínimo para texto claro sobre o pior caso (imagem branca) atingir 4.5:1.
  const scrimBase = oklchToHex({ l: 0.12, c: Math.min(tint * 0.3, 0.04), h: H });
  const sl = relativeLuminance(scrimBase);
  const alpha = clamp((1 - (1.05 / 4.5 - 0.05)) / (1 - sl), 0.55, 0.92);
  const [r, g, b] = hexToRgb(scrimBase).map((v) => Math.round(v * 255));
  const scrim = `linear-gradient(180deg,rgba(${r},${g},${b},${(alpha * 0.72).toFixed(2)}) 0%,rgba(${r},${g},${b},${alpha.toFixed(2)}) 100%)`;

  return { mode, bg, surface, surfaceElevated, primary, primaryForeground, accent, text, textMuted, border, interactiveHover, scrim, onImage: "#FFFFFF" };
}

/* ---------------- precedência ---------------- */

export type PaletteLayer = { primary_color?: string; accent_color?: string; theme_mode?: ThemeMode; background_color?: string; minimal?: boolean };

export type PaletteResolutionInput = {
  userIntent?: PaletteLayer | null;
  userOverrides?: PaletteLayer | null;
  projectState?: PaletteLayer | null;
  persisted?: PaletteLayer | null;
  aiInference?: PaletteLayer | null;
  nicheFallback?: PaletteLayer | null;
};

const SYSTEM_FALLBACK: PaletteLayer = { primary_color: "#2563EB", theme_mode: "light" };

/** Autoridade única de cor: user explicit > override > projeto > persistido > IA > nicho > sistema. */
export function resolveProjectPalette(input: PaletteResolutionInput): { palette: SemanticPalette; source: PaletteSource; layer: PaletteLayer } {
  const chain: Array<[PaletteSource, PaletteLayer | null | undefined]> = [
    ["user", input.userIntent],
    ["user", input.userOverrides],
    ["project", input.projectState],
    ["persisted", input.persisted],
    ["ai", input.aiInference],
    ["niche", input.nicheFallback],
    ["default", SYSTEM_FALLBACK],
  ];
  const pick = <K extends keyof PaletteLayer>(k: K): [PaletteLayer[K], PaletteSource] => {
    for (const [src, l] of chain) {
      const v = l?.[k];
      if (v !== undefined && v !== null && v !== "") return [v, src];
    }
    return [undefined as PaletteLayer[K], "default"];
  };
  const [primary, source] = pick("primary_color");
  const [mode] = pick("theme_mode");
  const [accent] = pick("accent_color");
  const [background] = pick("background_color");
  const [minimal] = pick("minimal");
  const layer: PaletteLayer = { primary_color: normHex(String(primary)), theme_mode: (mode as ThemeMode) ?? "light", accent_color: accent, background_color: background, minimal };
  return {
    palette: buildSemanticPalette(layer.primary_color!, layer.theme_mode!, { accent, background, minimal: !!minimal }),
    source,
    layer,
  };
}

/* ---------------- CSS canônico ---------------- */

export const PALETTE_STYLE_ID = "nexora-palette";

/** Bloco ÚNICO de tokens de cor (sem !important). Aliases legados apontam para os tokens. */
export function paletteToCss(p: SemanticPalette): string {
  return `:root{color-scheme:${p.mode};--nx-bg:${p.bg};--nx-surface:${p.surface};--nx-surface-elevated:${p.surfaceElevated};--nx-primary:${p.primary};--nx-primary-foreground:${p.primaryForeground};--nx-accent:${p.primary};--nx-accent2:${p.accent};--nx-secondary:${p.accent};--nx-text:${p.text};--nx-text-muted:${p.textMuted};--nx-muted:var(--nx-text-muted);--nx-border:${p.border};--nx-line:var(--nx-border);--nx-interactive-hover:${p.interactiveHover};--nx-scrim:${p.scrim};--nx-on-image:${p.onImage};--bg:var(--nx-bg);--surface:var(--nx-surface);--text:var(--nx-text);--muted:var(--nx-text-muted);--accent:var(--nx-primary);--accent2:var(--nx-accent2);--primary:var(--nx-primary);--border:var(--nx-border)}
html,body{background-color:var(--nx-bg);color:var(--nx-text)}
.btn-primary,.nx-btn-primary,[data-nx-role="cta"],button[type="submit"]{background-color:var(--nx-primary);color:var(--nx-primary-foreground);border-color:var(--nx-primary)}
.btn-primary:hover,.nx-btn-primary:hover,[data-nx-role="cta"]:hover,button[type="submit"]:hover{background-color:var(--nx-interactive-hover)}
.nx-card,[data-nx-surface]{background-color:var(--nx-surface-elevated);border-color:var(--nx-border);color:var(--nx-text)}
.hero-overlay,.nx-scrim,[data-nx-scrim]::before{background:var(--nx-scrim)}
.hero-overlay~*,.nx-scrim~*,[data-nx-scrim]>*{color:var(--nx-on-image)}`;
}

const STYLE_BLOCK_RX = new RegExp(`<style\\b[^>]*id=["']${PALETTE_STYLE_ID}["'][^>]*>[\\s\\S]*?<\\/style>`, "gi");
const FORBIDDEN_BLANKET_RX = /body\s*,\s*h1\s*,\s*h2\s*,\s*h3\s*,\s*p\s*,\s*a\s*,\s*li\s*,\s*span\s*\{\s*color\s*:[^}]*\}/gi;
const LEGACY_PALETTE_IMPORTANT_RX = /html,body\{background:var\(--nx-bg\)!important;color:var\(--nx-text\)!important\}[^<]*?section h1\+p,section h2\+p\{color:var\(--nx-muted\)!important\}/g;
const PAGE_BG_IMPORTANT_RX = /html,body\{background:[^}]*!important;background-image:none !important;color:[^}]*!important;\}[^<]*?body a:not\(\[class\*="btn"\]\):not\(\[class\*="button"\]\)\{color:[^}]*!important;\}/g;

/** Renderer: remove blocos concorrentes/patches globais de cor e grava o bloco canônico. */
export function applyCanonicalPalette(html: string, p: SemanticPalette): string {
  let out = String(html || "")
    .replace(STYLE_BLOCK_RX, "")
    .replace(FORBIDDEN_BLANKET_RX, "")
    .replace(LEGACY_PALETTE_IMPORTANT_RX, "")
    .replace(PAGE_BG_IMPORTANT_RX, "");
  const style = `<style id="${PALETTE_STYLE_ID}" data-mode="${p.mode}" data-primary="${p.primary}">${paletteToCss(p)}</style>`;
  // Último no <head>: mesma especificidade, vence pela ordem — sem !important.
  out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${style}</head>`) : style + out;
  return out;
}

/* ---------------- QA ---------------- */

export type PaletteIssue = { code: string; detail: string };

export function auditPaletteContrast(p: SemanticPalette): PaletteIssue[] {
  const pairs: Array<[string, string, string, number]> = [
    ["bg/text", p.bg, p.text, 4.5],
    ["bg/muted", p.bg, p.textMuted, 4.5],
    ["surface/text", p.surface, p.text, 4.5],
    ["surface/muted", p.surface, p.textMuted, 4.5],
    ["elevated/text", p.surfaceElevated, p.text, 4.5],
    ["primary/foreground", p.primary, p.primaryForeground, 4.5],
    ["hover/foreground", p.interactiveHover, p.primaryForeground, 4.5],
    ["bg/primary", p.bg, p.primary, 3],
  ];
  return pairs
    .map(([code, a, b, min]) => ({ code, r: contrastRatio(a, b), min }))
    .filter((x) => x.r < x.min - 0.01)
    .map((x) => ({ code: `CONTRAST_${x.code}`, detail: `${x.r.toFixed(2)}:1 < ${x.min}:1` }));
}

export function auditPaletteHtml(html: string, p?: SemanticPalette): PaletteIssue[] {
  const s = String(html || "");
  const issues: PaletteIssue[] = [];
  const canon = s.match(STYLE_BLOCK_RX) ?? [];
  if (canon.length !== 1) issues.push({ code: "CANONICAL_BLOCK_COUNT", detail: `${canon.length} blocos canônicos` });
  if (FORBIDDEN_BLANKET_RX.test(s)) issues.push({ code: "BLANKET_TEXT_COLOR", detail: "regra global de cor em textos" });
  FORBIDDEN_BLANKET_RX.lastIndex = 0;
  const importantColor = (s.match(/(?:^|[;{\s])(?:color|background(?:-color)?)\s*:[^;}]*!important/gi) ?? []).length;
  if (importantColor) issues.push({ code: "IMPORTANT_COLOR", detail: `${importantColor} declarações de cor com !important` });
  if (p) {
    const m = canon[0]?.match(/data-primary="(#[0-9A-F]{6})"/i)?.[1];
    if (m && normHex(m) !== p.primary) issues.push({ code: "STALE_PALETTE", detail: `bloco ${m} ≠ estado ${p.primary}` });
    issues.push(...auditPaletteContrast(p));
  }
  return issues;
}

/** Diretiva para o gerador: os tokens canônicos que o HTML deve consumir. */
export function paletteDirective(p: SemanticPalette, source: PaletteSource): string {
  return `\n\nDESIGN SYSTEM CANÔNICO (origem: ${source}; prevalece sobre nicho/referências):\nModo: ${p.mode === "dark" ? "escuro" : "claro"}.\nUse SOMENTE estas variáveis CSS para cor (nunca hex soltos em seções): --nx-bg ${p.bg}, --nx-surface ${p.surface}, --nx-surface-elevated ${p.surfaceElevated}, --nx-primary ${p.primary}, --nx-primary-foreground ${p.primaryForeground}, --nx-accent2 ${p.accent}, --nx-text ${p.text}, --nx-text-muted ${p.textMuted}, --nx-border ${p.border}, --nx-interactive-hover ${p.interactiveHover}, --nx-scrim (overlay para texto sobre imagem), --nx-on-image.\nRegras: fundo = --nx-bg; cartões = --nx-surface/--nx-surface-elevated; títulos/textos = --nx-text; secundários = --nx-text-muted (nunca opacidade); botões = --nx-primary com --nx-primary-foreground e hover --nx-interactive-hover; bordas = --nx-border; texto sobre foto exige camada com background:var(--nx-scrim) e color:var(--nx-on-image). Proibido !important em cor. Proibido pintar parágrafos com a cor primária.`;
}
