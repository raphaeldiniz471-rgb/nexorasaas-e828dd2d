/**
 * NEXORA — DESIGN SYSTEM TOKENS (fonte única de render).
 *
 * Antes desta camada, o render engine carregava hex hardcoded, paleta de
 * gráfico fixa e escalas tipográficas copiadas bloco a bloco — o que fazia
 * todo SaaS gerado parecer o mesmo template. Aqui centralizamos:
 *  - fallbacks de cor (usados só quando o design do projeto não define)
 *  - paleta de gráficos DERIVADA da cor do projeto (nunca fixa)
 *  - escala tipográfica hierárquica
 *  - motion e foco acessível
 *
 * Regra: nenhum componente do render engine deve declarar hex literal.
 */
import { readableForeground } from "@/lib/preview-theme-bridge";

/** Fallbacks — aplicados apenas na ausência de design do projeto. */
export const SURFACE_FALLBACK = {
  surface: "#0a0b14",
  surfaceMuted: "#0d0f1a",
  text: "#e2e8f0",
  textMuted: "#94a3b8",
  primary: "#6366f1",
  accent: "#22d3ee",
} as const;

function hexToHsl(hex: string): [number, number, number] | null {
  const m = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  let hu = 0;
  if (max === r) hu = ((g - b) / d) % 6;
  else if (max === g) hu = (b - r) / d + 2;
  else hu = (r - g) / d + 4;
  return [(hu * 60 + 360) % 360, s * 100, l * 100];
}

/**
 * Paleta de gráficos derivada do tema do projeto (harmonia analógica +
 * complementar). Dois projetos com cores diferentes NUNCA compartilham a
 * mesma paleta de dados.
 */
export function buildChartPalette(primary?: string, accent?: string, count = 6): string[] {
  const base = hexToHsl(primary || SURFACE_FALLBACK.primary) ?? [243, 75, 59];
  const alt = hexToHsl(accent || SURFACE_FALLBACK.accent) ?? [187, 85, 53];
  const [h, s, l] = base;
  const steps = [0, 180, 40, -40, 90, 140, 220, 300];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i === 1) { out.push(`hsl(${alt[0]} ${alt[1]}% ${alt[2]}%)`); continue; }
    const hue = (h + steps[i % steps.length] + 360) % 360;
    const sat = Math.min(92, Math.max(45, s + (i % 2 ? -8 : 6)));
    const lum = Math.min(78, Math.max(42, l + (i % 3 === 0 ? 0 : i % 3 === 1 ? 9 : -7)));
    out.push(`hsl(${hue.toFixed(0)} ${sat.toFixed(0)}% ${lum.toFixed(0)}%)`);
  }
  return out;
}

/** Cor de texto legível sobre um fundo arbitrário (WCAG). */
export const onColor = (bg: string) => readableForeground(bg);

/** Escala tipográfica hierárquica — usada por todos os blocos. */
export const TYPE = {
  display: "text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl",
  h1: "text-3xl font-semibold leading-tight tracking-tight md:text-5xl",
  h2: "text-2xl font-semibold leading-tight tracking-tight md:text-4xl",
  h3: "text-lg font-semibold leading-snug md:text-xl",
  lead: "text-lg leading-relaxed md:text-xl",
  body: "text-sm leading-relaxed md:text-base",
  caption: "text-xs leading-normal",
  eyebrow: "text-[11px] font-medium uppercase tracking-[0.18em]",
} as const;

/** Ritmo vertical das seções — evita espaçamentos aleatórios por bloco. */
export const SPACING = {
  sectionY: "py-16 md:py-24 xl:py-28",
  container: "mx-auto w-full max-w-6xl px-5 md:px-8 xl:max-w-7xl",
  stack: "space-y-6 md:space-y-8",
} as const;

/** Microinterações e foco acessível. */
export const MOTION = {
  hoverLift: "transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg",
  hoverGlow: "transition duration-200 hover:brightness-110 active:scale-[0.98]",
  focusRing:
    "outline-none focus-visible:ring-2 focus-visible:ring-[var(--nx-primary,currentColor)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--nx-surface,transparent)]",
  fadeIn: "animate-fade-in",
} as const;

/** Classe combinada para CTAs e elementos clicáveis customizados. */
export const INTERACTIVE = `${MOTION.hoverGlow} ${MOTION.focusRing}`;

/**
 * Paleta de gráficos em CSS puro, derivada dos tokens do preview
 * (--nx-primary/--nx-accent). Usada onde o componente não recebe o objeto
 * `design` por props — continua sendo tema do projeto, nunca hex fixo.
 */
export const CSS_CHART_PALETTE = [
  "var(--nx-primary)",
  "var(--nx-accent)",
  "color-mix(in oklch, var(--nx-primary) 55%, white)",
  "color-mix(in oklch, var(--nx-accent) 55%, black)",
  "color-mix(in oklch, var(--nx-primary) 45%, var(--nx-accent))",
  "color-mix(in oklch, var(--nx-accent) 70%, white)",
] as const;
