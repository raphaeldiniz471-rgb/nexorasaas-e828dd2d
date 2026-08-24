/**
 * NEXORA — COLOR INTENT ENGINE.
 *
 * Extrai a cor/paleta pedida explicitamente pelo usuário no prompt e a converte
 * em tokens reais de paleta. A intenção do usuário é SOBERANA: quando ele pede
 * "site de barbearia azul e dourado", a paleta gerada obedece o pedido, não o
 * default determinístico do nicho.
 */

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
  palette: IntentPalette;
};

type Hue = { name: string; hex: string; light: string; rx: RegExp };

/** Dicionário de cores em PT/EN → hex de acento. */
const HUES: Hue[] = [
  { name: "azul", hex: "#2563EB", light: "#60A5FA", rx: /\b(azul(?:ado|ada)?|blue|navy|marinho|anil)\b/i },
  { name: "ciano", hex: "#06B6D4", light: "#67E8F9", rx: /\b(ciano|cyan|turquesa|teal|água|agua marinha)\b/i },
  { name: "verde", hex: "#16A34A", light: "#4ADE80", rx: /\b(verde|green|esmeralda|emerald|menta|oliva)\b/i },
  { name: "lima", hex: "#84CC16", light: "#BEF264", rx: /\b(lima|lime|neon verde|verde lim[ãa]o)\b/i },
  { name: "amarelo", hex: "#EAB308", light: "#FDE047", rx: /\b(amarelo|amarela|yellow)\b/i },
  { name: "dourado", hex: "#C9A44A", light: "#E0C068", rx: /\b(dourad[oa]|ouro|gold|golden|champanhe)\b/i },
  { name: "laranja", hex: "#F97316", light: "#FDBA74", rx: /\b(laranja|orange|coral|[âa]mbar|amber)\b/i },
  { name: "vermelho", hex: "#DC2626", light: "#F87171", rx: /\b(vermelh[oa]|red|escarlate|carmim)\b/i },
  { name: "rosa", hex: "#EC4899", light: "#F9A8D4", rx: /\b(ros[ae]|pink|magenta|fúcsia|fucsia)\b/i },
  { name: "roxo", hex: "#7C3AED", light: "#C4B5FD", rx: /\b(roxo|roxa|violeta|violet|purple|lil[áa]s|l[íi]lac|[íi]ndigo|indigo)\b/i },
  { name: "marrom", hex: "#8B5E3C", light: "#C89F7B", rx: /\b(marrom|brown|caf[ée]|chocolate|terroso|terracota)\b/i },
  { name: "bege", hex: "#C4A484", light: "#E7D7C3", rx: /\b(bege|beige|areia|creme|nude)\b/i },
  { name: "prata", hex: "#94A3B8", light: "#CBD5E1", rx: /\b(prata|prateado|silver|grafite|cinza|gray|grey)\b/i },
];

const HEX_RX = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;

const DARK_RX = /\b(escur[oa]s?|dark|preto|preta|black|noturn[oa]|dark\s*mode|fundo\s+escuro|sombri[oa])\b/i;
const LIGHT_RX = /\b(clar[oa]s?|light|branc[oa]|white|clean|minimalista\s+clar[oa]|fundo\s+branco|light\s*mode)\b/i;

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
export function paletteFromAccents(accent: string, accent2: string, mood: "light" | "dark"): IntentPalette {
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
  const text = (prompt || "").replace(/\s+/g, " ");
  if (!text) return null;

  const hexes = Array.from(text.matchAll(HEX_RX)).map((m) => normHex(m[0]));
  const named: Hue[] = [];
  for (const h of HUES) {
    const m = h.rx.exec(text);
    if (m) named.push(h);
  }
  // Ordena os nomes pela posição no texto (primeira cor citada = primária).
  named.sort((a, b) => text.search(a.rx) - text.search(b.rx));

  if (!hexes.length && !named.length) return null;

  const wantsDark = DARK_RX.test(text);
  const wantsLight = LIGHT_RX.test(text);
  // Preto/branco puros contam apenas como mood, não como acento.
  const mood: "light" | "dark" = wantsLight && !wantsDark ? "light" : wantsDark ? "dark" : "dark";

  const accents = [...hexes, ...named.map((n) => n.hex)];
  const accent = accents[0] ?? (mood === "dark" ? "#C9A44A" : "#2563EB");
  const accent2 =
    accents[1] ??
    (named[0] ? named[0].light : mix(accent, mood === "dark" ? "#FFFFFF" : "#0B1020", 0.28));

  const requested = [
    ...named.map((n) => n.name),
    ...hexes,
    ...(wantsDark ? ["escuro"] : []),
    ...(wantsLight ? ["claro"] : []),
  ];

  return { requested, mood, palette: paletteFromAccents(accent, accent2, mood) };
}

/** Diretiva textual obrigatória para os motores de geração via LLM. */
export function colorIntentDirective(prompt: string): string {
  const intent = detectColorIntent(prompt);
  if (!intent) return "";
  const p = intent.palette;
  return `\n\nPALETA OBRIGATÓRIA PEDIDA PELO USUÁRIO (SOBERANA — prevalece sobre qualquer default de nicho, referência visual ou preferência sua):\nCores citadas no pedido: ${intent.requested.join(", ")}.\nModo: ${intent.mood === "dark" ? "escuro" : "claro"}.\nUse EXATAMENTE estes tokens no CSS do site:\n--bg: ${p.bg}; --surface: ${p.surface}; --text: ${p.text}; --muted: ${p.muted}; --accent: ${p.accent}; --accent2: ${p.accent2};\nRegras: fundo do site = --bg, cartões/blocos = --surface, títulos e textos = --text, textos secundários = --muted, botões/CTAs/links/destaques = --accent (gradientes podem combinar --accent com --accent2). É PROIBIDO gerar o site em outra família de cor (ex.: pedido "verde" e entrega "azul/violeta").`;
}
