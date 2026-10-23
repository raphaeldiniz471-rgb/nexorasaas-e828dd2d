/** Combinações do painel "Escolha as cores" — cada uma vira fato no prompt do motor. */
export type PaletteCombo = { id: string; label: string; hint: string; colors: [string, string, string]; mode: "dark" | "light" };

export const PALETTE_COMBOS: PaletteCombo[] = [
  { id: "classico", label: "Clássico Elegante", hint: "Sofisticação e profissionalismo", colors: ["#0E0E10", "#C8A24A", "#FBF1D3"], mode: "dark" },
  { id: "moderno", label: "Moderno e Minimalista", hint: "Limpo e organizado", colors: ["#1E3A8A", "#8A9099", "#E5E7EB"], mode: "light" },
  { id: "tecnologia", label: "Tecnologia e Inovação", hint: "Futuro e performance", colors: ["#0B2FB8", "#0A84FF", "#00E5FF"], mode: "dark" },
  { id: "natureza", label: "Natureza e Equilíbrio", hint: "Tranquilidade e confiança", colors: ["#0F6B3A", "#4CC38A", "#EEF4E6"], mode: "light" },
  { id: "energia", label: "Energia e Movimento", hint: "Dinamismo e criatividade", colors: ["#FF7A00", "#E50914", "#111114"], mode: "dark" },
  { id: "luxo", label: "Luxo e Exclusividade", hint: "Premium e alta performance", colors: ["#B8862F", "#9A6A2A", "#F8E2A8"], mode: "dark" },
  { id: "minimalista", label: "Minimalista", hint: "Simples e elegante", colors: ["#1F2933", "#9AA1A9", "#FFFFFF"], mode: "light" },
  { id: "vibrante", label: "Vibrante", hint: "Moderno e ousado", colors: ["#FF2E9A", "#7B1FFF", "#0A84FF"], mode: "dark" },
  { id: "misterioso", label: "Escuro e Misterioso", hint: "Elegância e poder", colors: ["#3A2A5C", "#140B24", "#5B21B6"], mode: "dark" },
  { id: "tropical", label: "Tropical", hint: "Leveza e positividade", colors: ["#0FB5A8", "#FFD43B", "#4ADE80"], mode: "light" },
  { id: "neon", label: "Neon", hint: "Futurista e moderno", colors: ["#FF00E5", "#4F2BFF", "#00F0FF"], mode: "dark" },
  { id: "corporativo", label: "Corporativo", hint: "Sério e confiável", colors: ["#0A1F4D", "#0B5CD6", "#E5E7EB"], mode: "light" },
];

export type CustomColors = { principal: string; secundaria: string; fundo: string; texto: string; links: string };

/** Escolha pronta → texto determinístico (o briefing/paleta lê hex e "tema"). */
export function appendPaletteCombo(prompt: string, c: PaletteCombo): string {
  // Principal (botões) = cor mais viva da combinação; nunca um cinza/neutro.
  const ch = (h: string) => { const n = parseInt(h.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, bl = n & 255; return Math.max(r, g, bl) - Math.min(r, g, bl); };
  const b = [...c.colors].sort((x, y) => ch(y) - ch(x))[0];
  const [a, d] = c.colors.filter((x) => x !== b);
  return `${prompt}\n\nCores escolhidas para o projeto: combinação "${c.label}" — cor principal ${b}, cor secundária ${a}, cor de destaque ${d}, tema ${c.mode === "dark" ? "escuro" : "claro"}. Use exatamente estas cores.`;
}

const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

/** Cores personalizadas → só entram os alvos marcados e hex válidos. */
export function appendCustomColors(prompt: string, c: CustomColors, on: Record<keyof CustomColors, boolean>): string {
  const names: Record<keyof CustomColors, string> = { principal: "cor principal (botões e destaques)", secundaria: "cor secundária (cards e seções)", fundo: "cor de fundo", texto: "cor do texto", links: "cor dos links" };
  const parts = (Object.keys(names) as (keyof CustomColors)[]).filter((k) => on[k] && isHex(c[k])).map((k) => `${names[k]} ${c[k].toUpperCase()}`);
  if (!parts.length) return prompt;
  const mode = on.fundo && isHex(c.fundo) ? (luma(c.fundo) < 0.5 ? " Tema escuro." : " Tema claro.") : "";
  return `${prompt}\n\nCores escolhidas para o projeto: ${parts.join(", ")}.${mode} Use exatamente estas cores.`;
}

function luma(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}
