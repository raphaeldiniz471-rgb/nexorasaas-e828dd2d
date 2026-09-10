/**
 * ETAPA 5 — CREATIVE DIRECTOR.
 * Gera um DESIGN SYSTEM inteiro por projeto (paleta derivada em HSL, escalas
 * tipográficas, espaçamento, grid, sombras, botões, cards, tratamento de
 * imagem, ritmo, densidade, hierarquia e motion) — não uma seleção em pool fixo.
 */
import type { Briefing, DesignSystem, Strategy } from "./types";
import { fnv1a, pickBySeed, rngFrom } from "./seed";
import { extractRequirements } from "./requirements";
import { buildSourceOfTruth } from "./source-of-truth";


const DISPLAY_FAMILIES = [
  "'Playfair Display', Georgia, serif",
  "'Fraunces', Georgia, serif",
  "'Sora', system-ui, sans-serif",
  "'Space Grotesk', system-ui, sans-serif",
  "'Archivo', system-ui, sans-serif",
  "'Syne', system-ui, sans-serif",
  "'Bricolage Grotesque', system-ui, sans-serif",
  "'Instrument Serif', Georgia, serif",
  "'Manrope', system-ui, sans-serif",
  "'Outfit', system-ui, sans-serif",
];
const BODY_FAMILIES = [
  "'Inter', system-ui, sans-serif",
  "'DM Sans', system-ui, sans-serif",
  "'Work Sans', system-ui, sans-serif",
  "'Plus Jakarta Sans', system-ui, sans-serif",
  "'Figtree', system-ui, sans-serif",
  "'IBM Plex Sans', system-ui, sans-serif",
];

const NICHE_HUE: Record<string, number> = {
  barbearia: 32,
  salao: 330,
  clinica: 195,
  restaurante: 18,
  academia: 96,
  advocacia: 218,
  imobiliaria: 208,
  ecommerce: 268,
  saas: 245,
  educacao: 232,
  eventos: 300,
  construcao: 28,
  automotivo: 8,
  pet: 168,
};

const USER_HUE: Array<[RegExp, number]> = [
  [/\bvermelh|red\b/i, 0],
  [/\blaranja|orange/i, 26],
  [/\bamarel|dourad|gold|yellow/i, 45],
  [/\bverde|green/i, 140],
  [/\bciano|turquesa|teal/i, 180],
  [/\bazul|blue/i, 215],
  [/\broxo|violeta|purple/i, 270],
  [/\brosa|pink|magenta/i, 330],
  [/\bpreto|dark|escuro/i, 220],
];

function hsl(h: number, s: number, l: number) {
  return `hsl(${((h % 360) + 360) % 360} ${Math.max(0, Math.min(100, s))}% ${Math.max(0, Math.min(100, l))}%)`;
}

/** Hue de uma cor hexadecimal informada pelo usuário (#rgb ou #rrggbb). */
function hueFromHex(raw: string): number | null {
  const m = raw.trim().match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!m) return null;
  const hex = m[1]!.length === 3 ? m[1]!.split("").map((c) => c + c).join("") : m[1]!;
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const bl = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, bl);
  const min = Math.min(r, g, bl);
  const d = max - min;
  if (d === 0) return 0;
  const h = max === r ? ((g - bl) / d) % 6 : max === g ? (bl - r) / d + 2 : (r - g) / d + 4;
  return Math.round(((h * 60) % 360 + 360) % 360);
}


export function generateDesignSystem(b: Briefing, s: Strategy, seed: string): DesignSystem {
  const rnd = rngFrom(`${seed}|design|${b.niche}|${b.positioning}`);
  const req = extractRequirements(b.rawPrompt);
  const prefText = `${b.visualPreferences.join(" ")} ${req.colors.join(" ")} ${b.rawPrompt}`;
  const colorText = `${b.visualPreferences.join(" ")} ${req.colors.join(" ")}`;

  // 1º cor pedida em hex, 2º cor pedida por nome, 3º hue do nicho.
  const hexHue = req.colors.map(hueFromHex).find((h) => h !== null) ?? null;
  const userHue = hexHue ?? USER_HUE.find(([rx]) => rx.test(colorText))?.[1];
  const baseHue = userHue ?? (NICHE_HUE[b.niche] ?? 210) + Math.round((rnd() - 0.5) * 40);

  const premium = b.positioning === "premium" || b.positioning === "luxury";
  // Modo escuro é DECISÃO, não sorteio: só quando pedido ou quando o tom/nicho pede.
  const dark = /\bescuro|dark|noturn|preto|black/i.test(prefText) || (premium && /ousad|urban|noite|night/i.test(prefText));

  const sat = premium ? 24 + Math.round(rnd() * 24) : 46 + Math.round(rnd() * 30);
  const accentHue = baseHue + (rnd() > 0.5 ? 28 : -28) + Math.round(rnd() * 14);
  const secondaryHue = baseHue + 180 + Math.round((rnd() - 0.5) * 30);


  const color: DesignSystem["color"] = dark
    ? {
        primary: hsl(baseHue, sat + 12, 58),
        secondary: hsl(secondaryHue, sat, 52),
        accent: hsl(accentHue, sat + 18, 62),
        background: hsl(baseHue, 12, 6 + Math.round(rnd() * 4)),
        surface: hsl(baseHue, 12, 11 + Math.round(rnd() * 4)),
        surfaceAlt: hsl(baseHue, 12, 15),
        text: hsl(baseHue, 8, 96),
        mutedText: hsl(baseHue, 8, 68),
        border: hsl(baseHue, 12, 22),
        onPrimary: hsl(baseHue, 20, 8),
      }
    : {
        primary: hsl(baseHue, sat + 8, 38),
        secondary: hsl(secondaryHue, sat - 6, 42),
        accent: hsl(accentHue, sat + 14, 48),
        background: hsl(baseHue, 22, 98),
        surface: hsl(baseHue, 24, 95),
        surfaceAlt: hsl(baseHue, 20, 92),
        text: hsl(baseHue, 26, 12),
        mutedText: hsl(baseHue, 12, 40),
        border: hsl(baseHue, 18, 86),
        onPrimary: hsl(baseHue, 30, 99),
      };

  // SOBERANIA DO PROMPT: cores explícitas por papel vencem qualquer paleta gerada.
  const sot = buildSourceOfTruth(b.rawPrompt ?? "");
  const lum = (hex: string) => {
    const h = hex.replace("#", "");
    const [r, g, bl] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
    const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl);
  };
  if (sot.design.background) {
    const l = lum(sot.design.background);
    color.background = sot.design.background;
    color.surface = l < 0.5 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.04)";
    color.surfaceAlt = l < 0.5 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.07)";
    color.border = l < 0.5 ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.14)";
    color.text = sot.design.text ?? (l < 0.5 ? "#f5f5f5" : "#14161a");
    color.mutedText = l < 0.5 ? "rgba(245,245,245,.72)" : "rgba(20,22,26,.68)";
  } else if (sot.design.text) {
    color.text = sot.design.text;
  }
  if (sot.design.heading) color.heading = sot.design.heading;
  if (sot.design.button) {
    color.primary = sot.design.button;
    color.onPrimary = lum(sot.design.button) < 0.5 ? "#ffffff" : "#111111";
  }



  // TIPOGRAFIA COM AUTORIDADE: 1) fonte pedida, 2) direção do nicho/posicionamento,
  // 3) fallback determinístico. Nunca sorteio puro.
  const requestedFont = req.fonts[0];
  const directedDisplay =
    b.positioning === "luxury" || b.positioning === "premium"
      ? "'Playfair Display', Georgia, serif"
      : b.niche === "restaurante" || b.niche === "eventos"
        ? "'Fraunces', Georgia, serif"
        : b.niche === "saas" || b.niche === "ecommerce"
          ? "'Space Grotesk', system-ui, sans-serif"
          : b.niche === "advocacia" || b.niche === "clinica"
            ? "'Instrument Serif', Georgia, serif"
            : b.tone === "ousado"
              ? "'Syne', system-ui, sans-serif"
              : null;
  const display = requestedFont
    ? `'${requestedFont}', system-ui, sans-serif`
    : directedDisplay ?? pickBySeed(DISPLAY_FAMILIES, `${seed}|display|${b.niche}|${b.positioning}`);
  const body = sot.design.fontBody
    ? `'${sot.design.fontBody}', system-ui, sans-serif`
    : pickBySeed(BODY_FAMILIES, `${seed}|body|${b.tone}`);



  const density: DesignSystem["density"] = premium ? "spacious" : b.specificity > 0.6 ? "balanced" : rnd() > 0.6 ? "balanced" : "compact";
  const unit = density === "spacious" ? 10 : density === "balanced" ? 8 : 6;
  const scaleRatio = premium ? 1.28 : 1.2 + rnd() * 0.12;

  const headingBase = premium ? 3.2 : 2.7 + rnd() * 0.7;
  const headingScale = [0, 1, 2, 3].map((i) => `${(headingBase / Math.pow(scaleRatio, i)).toFixed(2)}rem`);
  const bodyScale = ["1.125rem", "1rem", "0.9375rem", "0.8125rem"];

  const radiusBase = premium ? 4 + Math.round(rnd() * 6) : 8 + Math.round(rnd() * 16);
  const shadowAlpha = dark ? 0.55 : 0.12;

  const hierarchy: DesignSystem["hierarchy"] = premium ? "editorial" : b.desiredAction === "comprar" ? "impact" : "systematic";
  const gridStrategy = (["grid", "asymmetric", "bento", "editorial"] as const)[fnv1a(`${seed}|grid`) % 4];

  const ds: DesignSystem = {
    version: "NGE_DESIGN_V1",
    mode: dark ? "dark" : "light",
    color,
    typography: {
      display,
      body,
      headingScale,
      bodyScale,
      headingWeight: /serif/.test(display) ? 600 : 700,
      letterSpacing: premium ? "-0.02em" : "-0.01em",
      lineHeight: density === "spacious" ? "1.7" : "1.6",
    },
    spacing: {
      unit,
      scale: [1, 2, 3, 4, 6, 8, 12, 16].map((m) => `${(unit * m) / 16}rem`),
      sectionY: `${(unit * (density === "spacious" ? 12 : density === "balanced" ? 9 : 7)) / 16}rem`,
      blockGap: `${(unit * 3) / 16}rem`,
    },
    container: { max: premium ? "1120px" : gridStrategy === "editorial" ? "1040px" : "1200px", gutter: "1.25rem" },
    radius: {
      sm: `${Math.round(radiusBase / 2)}px`,
      md: `${radiusBase}px`,
      lg: `${radiusBase * 2}px`,
      pill: "999px",
    },
    shadow: {
      sm: `0 1px 2px hsl(0 0% 0% / ${shadowAlpha * 0.6})`,
      md: `0 8px 24px -12px hsl(0 0% 0% / ${shadowAlpha})`,
      lg: `0 30px 60px -30px hsl(0 0% 0% / ${shadowAlpha * 1.4})`,
    },
    button: {
      style: premium ? (dark ? "outline" : "solid") : (["solid", "solid", "gradient", "outline"] as const)[fnv1a(`${seed}|btn`) % 4],
      radius: radiusBase > 14 ? "999px" : `${radiusBase}px`,
      paddingY: density === "spacious" ? "0.95rem" : "0.8rem",
      paddingX: density === "spacious" ? "1.9rem" : "1.5rem",
      weight: 600,
      uppercase: premium && /serif/.test(display),
    },
    card: {
      style: dark ? (premium ? "glass" : "bordered") : (["bordered", "elevated", "flat"] as const)[fnv1a(`${seed}|card`) % 3],
      padding: density === "spacious" ? "1.75rem" : "1.35rem",
      radius: `${radiusBase}px`,
    },
    imageTreatment: {
      ratio: (["4/3", "3/2", "16/10", "1/1"] as const)[fnv1a(`${seed}|ratio`) % 4],
      radius: `${radiusBase}px`,
      filter: premium ? "saturate(0.92) contrast(1.05)" : "saturate(1.05)",
      overlay: dark ? "linear-gradient(180deg, hsl(0 0% 0% / .1), hsl(0 0% 0% / .65))" : "linear-gradient(180deg, hsl(0 0% 0% / .05), hsl(0 0% 0% / .45))",
    },
    rhythm: [],
    density,
    hierarchy,
    motion: { profile: premium ? "subtle" : rnd() > 0.7 ? "expressive" : "subtle", duration: "420ms", easing: "cubic-bezier(.2,.7,.2,1)" },
    grid: { columns: gridStrategy === "bento" ? 6 : 12, strategy: gridStrategy },
    fingerprint: "",
  };

  ds.fingerprint = fnv1a(
    [ds.mode, ds.color.primary, ds.color.accent, ds.typography.display, ds.density, ds.hierarchy, ds.grid.strategy, ds.card.style, ds.button.style, ds.imageTreatment.ratio].join("|"),
  ).toString(36);

  return ds;
}

/** Variáveis CSS do design system — usadas pelo renderer e persistidas. */
export function designSystemCss(ds: DesignSystem): string {
  return `:root{
  --bg:${ds.color.background};--surface:${ds.color.surface};--surface-alt:${ds.color.surfaceAlt};
  --text:${ds.color.text};--heading:${ds.color.heading ?? ds.color.text};--muted:${ds.color.mutedText};--border:${ds.color.border};
  --primary:${ds.color.primary};--secondary:${ds.color.secondary};--accent:${ds.color.accent};--on-primary:${ds.color.onPrimary};
  --font-display:${ds.typography.display};--font-body:${ds.typography.body};
  --h1:${ds.typography.headingScale[0]};--h2:${ds.typography.headingScale[1]};--h3:${ds.typography.headingScale[2]};--h4:${ds.typography.headingScale[3]};
  --radius-sm:${ds.radius.sm};--radius:${ds.radius.md};--radius-lg:${ds.radius.lg};
  --shadow-sm:${ds.shadow.sm};--shadow:${ds.shadow.md};--shadow-lg:${ds.shadow.lg};
  --section-y:${ds.spacing.sectionY};--gap:${ds.spacing.blockGap};--container:${ds.container.max};--gutter:${ds.container.gutter};
  --img-radius:${ds.imageTreatment.radius};--img-ratio:${ds.imageTreatment.ratio};--img-filter:${ds.imageTreatment.filter};
  --motion:${ds.motion.duration};--ease:${ds.motion.easing};
}`;
}
