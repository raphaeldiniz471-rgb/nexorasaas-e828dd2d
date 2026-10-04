/**
 * NEXORA — COLOR INTENT ENGINE.
 *
 * Extrai a cor/paleta pedida explicitamente pelo usuário no prompt e a converte
 * em tokens reais de paleta. A intenção do usuário é SOBERANA: quando ele pede
 * "site de barbearia azul e dourado", a paleta gerada obedece o pedido, não o
 * default determinístico do nicho.
 */

import { buildSemanticPalette } from "./site-state/palette";

export type IntentPalette = {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
};

export type ColorIntent = {
  /** Nomes/hex citados pelo usuário, na ordem em que apareceram. */
  requested: string[];
  mood: "light" | "dark";
  /** true somente quando o usuário pediu explicitamente fundo/tema claro ou escuro. */
  explicitMood: boolean;
  primary: string;
  accent2: string | null;
  /** Fundo explícito ("fundo preto", "fundo branco"). */
  background: string | null;
  minimal: boolean;
  palette: IntentPalette;
};

type Hue = { name: string; hex: string; light: string; rx: RegExp };

/**
 * Dicionário de cores em PT/EN → hex de acento.
 * Os tokens são compilados com tolerância a plural ("verdes"), acentuação
 * ("âmbar"/"ambar") e variação de gênero — o usuário escreve como fala.
 */
type HueSeed = { name: string; hex: string; light: string; tokens: string[] };

const HUE_SEEDS: HueSeed[] = [
  { name: "azul", hex: "#2563EB", light: "#60A5FA", tokens: ["azul", "azulado", "azulada", "blue", "navy", "marinho", "anil"] },
  { name: "ciano", hex: "#06B6D4", light: "#67E8F9", tokens: ["ciano", "cyan", "turquesa", "teal", "agua marinha", "aqua"] },
  { name: "verde", hex: "#16A34A", light: "#4ADE80", tokens: ["verde", "green", "esmeralda", "emerald", "menta", "oliva", "musgo"] },
  { name: "lima", hex: "#84CC16", light: "#BEF264", tokens: ["lima", "lime", "verde limao", "neon verde"] },
  { name: "amarelo", hex: "#EAB308", light: "#FDE047", tokens: ["amarelo", "amarela", "yellow", "mostarda"] },
  { name: "dourado", hex: "#C9A44A", light: "#E0C068", tokens: ["dourado", "dourada", "ouro", "gold", "golden", "champanhe"] },
  { name: "laranja", hex: "#F97316", light: "#FDBA74", tokens: ["laranja", "orange", "coral", "ambar", "amber", "tangerina"] },
  { name: "vermelho", hex: "#DC2626", light: "#F87171", tokens: ["vermelho", "vermelha", "red", "escarlate", "carmim", "bordo"] },
  { name: "rosa", hex: "#EC4899", light: "#F9A8D4", tokens: ["rosa", "rose", "pink", "magenta", "fucsia", "salmao"] },
  { name: "roxo", hex: "#7C3AED", light: "#C4B5FD", tokens: ["roxo", "roxa", "violeta", "violet", "purple", "lilas", "lilac", "indigo", "uva"] },
  { name: "marrom", hex: "#8B5E3C", light: "#C89F7B", tokens: ["marrom", "brown", "cafe", "chocolate", "terroso", "terracota", "caramelo"] },
  { name: "bege", hex: "#C4A484", light: "#E7D7C3", tokens: ["bege", "beige", "areia", "creme", "nude", "off white"] },
  { name: "prata", hex: "#94A3B8", light: "#CBD5E1", tokens: ["prata", "prateado", "silver", "grafite", "cinza", "chumbo", "gray", "grey"] },
];

/** Remove acentos para casar "âmbar" com "ambar" e "lilás" com "lilas". */
function deburr(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const HUES: Hue[] = HUE_SEEDS.map((seed) => ({
  name: seed.name,
  hex: seed.hex,
  light: seed.light,
  // plural e concordância: verde/verdes, dourado/dourados, azul/azuis.
  rx: new RegExp(
    `\\b(?:${seed.tokens
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+"))
      .map((t) => `${t}(?:s|es|is)?`)
      .join("|")})\\b`,
    "i",
  ),
}));

const HEX_RX = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;

const DARK_RX = /\b(escur[oa]s?|dark|pret[oa]s?|black|noturn[oa]s?|dark\s*mode|fundo\s+escuro|sombri[oa]s?)\b/i;
const LIGHT_RX = /\b(clar[oa]s?|light|branc[oa]s?|white|clean|minimalista\s+clar[oa]|fundo\s+branco|light\s*mode)\b/i;

function normHex(h: string): string {
  const v = h.replace("#", "");
  const full = v.length === 3 ? v.split("").map((c) => c + c).join("") : v;
  return `#${full.toUpperCase()}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const v = normHex(hex).slice(1);
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}
function mix(a: string, b: string, ratio: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * ratio, g1 + (g2 - g1) * ratio, b1 + (b2 - b1) * ratio);
}

/** Constrói uma paleta completa e acessível a partir do acento pedido. */
export function paletteFromAccents(accent: string, accent2: string, mood: "light" | "dark", background?: string | null, minimal = false): IntentPalette {
  const sp = buildSemanticPalette(accent, mood, { accent: accent2, background, minimal });
  return { bg: sp.bg, surface: sp.surface, text: sp.text, muted: sp.textMuted, accent: sp.primary, accent2: sp.accent };
}

/** @deprecated mistura linear legada — mantida só para compatibilidade. */
export function legacyPaletteFromAccents(accent: string, accent2: string, mood: "light" | "dark"): IntentPalette {
  if (mood === "dark") {
    const bg = mix("#050507", accent, 0.06);
    return {
      bg,
      surface: mix(bg, accent, 0.1),
      text: mix("#FFFFFF", accent, 0.06),
      muted: mix("#FFFFFF", bg, 0.55),
      accent,
      accent2,
    };
  }
  const bg = mix("#FFFFFF", accent, 0.03);
  return {
    bg,
    surface: mix("#FFFFFF", accent, 0.07),
    text: mix("#0B1020", accent, 0.12),
    muted: mix("#5A6478", accent, 0.1),
    accent,
    accent2,
  };
}

/**
 * Detecta a intenção de cor no prompt do usuário.
 * Retorna null quando o usuário não pediu cor alguma (aí o nicho decide).
 */
export function detectColorIntent(prompt: string): ColorIntent | null {
  // Texto entre aspas é nome/conteúdo literal ("Casa Verde"), não intenção de cor.
  const raw = (prompt || "").replace(/["“”][^"“”]*["“”]/g, " ").replace(/\s+/g, " ");
  if (!raw) return null;
  const text = deburr(raw);

  const hexes = Array.from(raw.matchAll(HEX_RX)).map((m) => normHex(m[0]));
  const named: Hue[] = [];
  for (const h of HUES) {
    const m = h.rx.exec(text);
    if (m) named.push(h);
  }
  // Ordena os nomes pela posição no texto (primeira cor citada = primária).
  named.sort((a, b) => text.search(a.rx) - text.search(b.rx));

  // "azul escuro" descreve o TOM da cor, não o tema: remove antes de medir o modo.
  const moodText = HUES.reduce(
    (acc, h) => acc.replace(new RegExp(`(${h.rx.source.replace(/^\\b|\\b$/g, "")})\\s+(?:bem\\s+|super\\s+|meio\\s+)?(?:escur|clar)[oa]s?\\b`, "gi"), "$1"),
    text,
  );
  const wantsDark = DARK_RX.test(moodText);
  const wantsLight = LIGHT_RX.test(moodText);
  const minimal = /\bminimalista|minimal|clean\b/i.test(text);
  const explicitNeutral = /\b(branc[oa]s?|pret[oa]s?|white|black|fundo\s+(?:escur|clar)|(?:tema|modo)\s+(?:escur|clar)|dark\s*mode|light\s*mode)/i.test(moodText);
  if (!hexes.length && !named.length && !explicitNeutral) return null;
  // Ausência de "escuro" NÃO significa dark: padrão é claro.
  const mood: "light" | "dark" = wantsDark && !wantsLight ? "dark" : wantsDark && wantsLight ? (moodText.search(DARK_RX) < moodText.search(LIGHT_RX) ? "dark" : "light") : "light";
  const background = /\bfundo\s+(?:para\s+|em\s+|de\s+|todo\s+)?pret[oa]|\bpreto\s+absoluto|\bblack\s+background/i.test(moodText)
    ? "#000000"
    : /\bfundo\s+(?:para\s+|em\s+|de\s+|todo\s+)?branc[oa]|\bwhite\s+background/i.test(moodText) ? "#FFFFFF" : null;

  // "verde claro", "azuis escuros": o modificador ao lado do nome muda o tom.
  const toneOf = (h: Hue): string => {
    const src = h.rx.source.replace(/^\\b|\\b$/g, "");
    if (new RegExp(`${src}\\s*(?:e\\s+)?(?:bem\\s+|super\\s+|meio\\s+)?clar[oa]s?\\b`, "i").test(text)) return h.light;
    if (new RegExp(`${src}\\s*(?:e\\s+)?(?:bem\\s+|super\\s+|meio\\s+)?escur[oa]s?\\b`, "i").test(text)) return mix(h.hex, "#000000", 0.3);
    return h.hex;
  };

  const accents = [...hexes, ...named.map(toneOf)];
  // Sem matiz citado ("site branco minimalista"): primária neutra coerente com o modo.
  const accent = accents[0] ?? (mood === "dark" ? "#E5E7EB" : "#111827");
  const secondary = accents[1] ?? (named[0] ? named[0].light : null);
  const accent2 =
    secondary && normHex(secondary) !== normHex(accent)
      ? secondary
      : mix(accent, mood === "dark" ? "#FFFFFF" : "#0B1020", 0.28);

  const requested = [
    ...named.map((n) => n.name),
    ...hexes,
    ...(wantsDark ? ["escuro"] : []),
    ...(wantsLight ? ["claro"] : []),
  ];

  const neutral = !accents.length;
  return {
    requested,
    mood,
    explicitMood: wantsDark || wantsLight,
    primary: normHex(accent),
    accent2: accents[1] ? normHex(accents[1]) : null,
    background,
    minimal: minimal || neutral,
    palette: paletteFromAccents(accent, accent2, mood, background, minimal || neutral),
  };
}

/** Diretiva textual obrigatória para os motores de geração via LLM. */
export function colorIntentDirective(prompt: string): string {
  const intent = detectColorIntent(prompt);
  if (!intent) return "";
  const p = intent.palette;
  return `\n\nPALETA OBRIGATÓRIA PEDIDA PELO USUÁRIO (SOBERANA — prevalece sobre qualquer default de nicho, referência visual ou preferência sua):\nCores citadas no pedido: ${intent.requested.join(", ")}.\nModo: ${intent.mood === "dark" ? "escuro" : "claro"}.\nUse EXATAMENTE estes tokens no CSS do site:\n--bg: ${p.bg}; --surface: ${p.surface}; --text: ${p.text}; --muted: ${p.muted}; --accent: ${p.accent}; --accent2: ${p.accent2};\nRegras: fundo do site = --bg, cartões/blocos = --surface, títulos e textos = --text, textos secundários = --muted, botões/CTAs/links/destaques = --accent (gradientes podem combinar --accent com --accent2). É PROIBIDO gerar o site em outra família de cor (ex.: pedido "verde" e entrega "azul/violeta").`;
}
