/**
 * CREATIVE DESIGN BRIDGE — P0.1 / P2
 *
 * Traduz o Creative Blueprint CONGELADO em tokens concretos de design que o
 * renderer consome (`manifest.blueprint.design`). Sem esta ponte, todas as
 * decisões do Creative Brain morriam em texto e o renderer caía no
 * SURFACE_FALLBACK — fazendo todo projeto parecer o mesmo template.
 *
 * Regras:
 *  - 100% determinístico (sem Math.random / Date.now).
 *  - Nunca sobrescreve chave personalizada pelo usuário (`_customized` / `userLocked`).
 *  - Materializa também motion, grid, radius, type scale, hierarquia de cor e
 *    superfície, dark mode, imagery, iconografia, CTA, hero, cards e
 *    identidades (dashboard / landing / crud / navigation).
 */
import type { CreativeBlueprint } from "./creative-blueprint";

export type CreativeDesignTokens = Record<string, unknown> & {
  mood: string;
  primary: string;
  accent: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  font: string;
  density: string;
  layout: string;
};

function hexToHsl(hex: string): [number, number, number] {
  const m = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(hex.trim());
  if (!m) return [243, 75, 59];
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

function hslToHex(h: number, s: number, l: number): string {
  const S = Math.min(100, Math.max(0, s)) / 100;
  const L = Math.min(100, Math.max(0, l)) / 100;
  const c = (1 - Math.abs(2 * L - 1)) * S;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x]
    : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = L - c / 2;
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r1)}${to(g1)}${to(b1)}`;
}

/** Deslocamento de matiz determinístico derivado do nome da paleta. */
const PALETTE_SHIFT: Record<string, number> = {
  "azul-profundo": 0, "verde-clinico": 128, "grafite-ambar": 36, "indigo-neutro": 250,
  "terracota-areia": 18, "petroleo-menta": 168, "roxo-tecnologico": 272, "preto-ouro": 45,
};

function fontKind(family: string, scale: string): string {
  if (/mono|IBM Plex/i.test(family)) return "mono";
  if (/Fraunces|Lora|serif/i.test(family)) return "serif";
  if (scale === "display" || /Archivo|Sora|Epilogue/i.test(family)) return "display";
  return "sans";
}

export function creativeDesignTokens(bp: CreativeBlueprint): CreativeDesignTokens {
  const ds = bp.designSystem;
  const arch = ds.architecture;
  const dark = ds.colors.surface === "dark-first";
  const shift = PALETTE_SHIFT[ds.colors.palette] ?? 0;

  const [ph, ps, pl] = hexToHsl(ds.colors.primary);
  const primary = hslToHex(ph + shift * 0.12, Math.max(40, ps), dark ? Math.max(48, pl) : Math.min(52, pl));
  const [ah, as_, al] = hexToHsl(ds.colors.accent);
  const accent = hslToHex(ah + shift * 0.18 + 24, Math.max(45, as_), dark ? 58 : 46);

  const surface = dark ? hslToHex(ph + shift * 0.1, 26, 7) : hslToHex(ph + shift * 0.1, 28, 98);
  const surfaceMuted = dark ? hslToHex(ph + shift * 0.1, 24, 11) : hslToHex(ph + shift * 0.1, 24, 94);
  const text = dark ? hslToHex(ph, 18, 93) : hslToHex(ph, 30, 12);
  const textMuted = dark ? hslToHex(ph, 14, 68) : hslToHex(ph, 16, 42);
  const border = dark ? "rgba(255,255,255,0.10)" : "rgba(12,18,32,0.10)";

  const radiusMap: Record<string, string> = {
    sharp: "0px", subtle: "6px", soft: "12px", rounded: "18px", pill: "999px",
  };
  const motionMap: Record<string, string> = {
    none: "0ms", subtle: "160ms", smooth: "220ms", kinetic: "320ms",
  };
  const scaleMap: Record<string, string> = {
    condensed: "1.180", balanced: "1.250", display: "1.333", editorial: "1.414",
  };

  return {
    mood: ds.colors.palette,
    palette: ds.colors.palette,
    primary,
    accent,
    secondary: surfaceMuted,
    surface,
    surfaceMuted,
    text,
    textMuted,
    border,
    font: fontKind(ds.typography.family, ds.typography.scale),
    fontFamily: ds.typography.family,
    headingWeight: ds.typography.headingWeight,
    typeScale: scaleMap[ds.typography.scale] ?? "1.250",
    density: ds.spacing.density,
    layout: arch?.nav?.startsWith("top") ? "topbar" : arch?.nav === "split-header" ? "split" : "sidebar",
    // ── P2 — inteligência declarada virando artefato ──────────────────
    radius: radiusMap[ds.radius] ?? "12px",
    shadows: ds.shadows,
    grid: ds.grid,
    rhythm: ds.spacing.rhythm,
    sectionGap: ds.spacing.sectionGap,
    motion: ds.motion,
    motionDuration: motionMap[ds.motion] ?? "220ms",
    transition: bp.microinteractions.transitions,
    animationStyle: bp.microinteractions.animations.join("|") || "none",
    hoverStyle: bp.microinteractions.hover,
    loadingStyle: bp.microinteractions.loading,
    darkMode: dark ? "dark-first" : "light-first",
    colorHierarchy: [primary, accent, surfaceMuted, textMuted],
    surfaceHierarchy: [surface, surfaceMuted, border],
    imagery: bp.branding.artDirection,
    illustrationStyle: bp.branding.style,
    iconography: arch?.card === "brutal" ? "outline-bold" : arch?.card === "glass" ? "duotone" : "outline",
    ctaStyle: `${arch?.conversion ?? "direct"}/${bp.landing.cta.primary ? "explicit" : "implicit"}`,
    heroComposition: arch?.hero ?? bp.landing.hero.variant,
    cardSystem: bp.ui.cards || (arch?.card ?? "flat"),
    dashboardIdentity: bp.ui.dashboards[0]?.layout ?? `${arch?.dashboard.kpi ?? "cards"}/${arch?.dashboard.density ?? "balanced"}`,
    landingIdentity: bp.landing.sectionOrder.join(">"),
    crudIdentity: `${arch?.table ?? "rows"}/${arch?.form ?? "stacked"}`,
    navigationIdentity: bp.ui.menus || (arch?.nav ?? "sidebar"),
    responsiveness: ds.responsiveness.strategy,
    breakpoints: ds.responsiveness.breakpoints,
    architectureId: ds.architectureId,
    creativeSignature: bp.signature,
  };
}

/**
 * Aplica os tokens criativos sobre o design atual sem jamais sobrescrever
 * personalizações do usuário.
 */
export function applyCreativeDesign(
  current: Record<string, unknown> | undefined,
  bp: CreativeBlueprint,
): Record<string, unknown> {
  const cur = (current ?? {}) as Record<string, unknown> & {
    userLocked?: boolean; _customized?: Record<string, boolean>;
  };
  if (cur.userLocked) return cur;
  const customized = cur._customized ?? {};
  const next: Record<string, unknown> = { ...cur };
  const tokens = creativeDesignTokens(bp);
  for (const [k, v] of Object.entries(tokens)) {
    if (customized[k]) continue;
    next[k] = v;
  }
  next.source = "creative_blueprint";
  return next;
}
