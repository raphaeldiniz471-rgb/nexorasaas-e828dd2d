/** Insígnia da marca na vitrine (pura): moldura geométrica escolhida pela semente do pedido e glifo do cadastro principal; cores só da paleta. */
import { SAAS_ICONS } from "./art-direction";

const FRAMES = [
  "M24 3l17 6v13c0 11-7 19-17 23C14 41 7 33 7 22V9z",
  "M24 3l18 10.5v21L24 45 6 34.5v-21z",
  "M24 3a21 21 0 1 0 0 42a21 21 0 1 0 0-42z",
  "M15 4h18l11 11v18L33 44H15L4 33V15z",
  "M24 3c14 0 21 7 21 21s-7 21-21 21S3 38 3 24 10 3 24 3z",
  "M10 4h28a6 6 0 0 1 6 6v20L30 44H10a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6z",
] as const;

/** Glifos próprios da insígnia, escolhidos por palavras do pedido; sem palavra conhecida vale o ícone do cadastro principal. */
const GLYPHS: Array<[RegExp, string]> = [
  [/barbe|cabele|sal[aã]o de beleza|(?:de|em)\s+est[eé]tica|esteticista/i, "M9 6a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM8.1 8.1L20 20M8.1 15.9L20 4"],
  [/m[eé]dic|cl[ií]nic|hospital|consult[oó]rio|enferm|odonto|dentist|fisioter/i, "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"],
  [/academia|treino|fitness|muscula|crossfit|personal/i, "M6.5 6.5v11M3 9v6M17.5 6.5v11M21 9v6M6.5 12h11"],
  [/veterin|pet ?shop|\bpets?\b|canil/i, "M12 20c-3 0-5-1.5-5-3.5S9.5 12 12 12s5 2.5 5 4.5-2 3.5-5 3.5zM7.5 9.5a1.5 2 0 1 1-3 0a1.5 2 0 0 1 3 0zM11.5 5.5a1.5 2 0 1 1-3 0a1.5 2 0 0 1 3 0zM15.5 5.5a1.5 2 0 1 1-3 0a1.5 2 0 0 1 3 0zM19.5 9.5a1.5 2 0 1 1-3 0a1.5 2 0 0 1 3 0z"],
  [/restaurante|lanchonete|pizzaria|padaria|cafeteria|hamburg|card[aá]pio|cozinha/i, "M7 3v7a2 2 0 0 0 2 2v9M5 3v5M9 3v5M17 3c-2 2-3 5-3 8h3v10"],
  [/oficina|mec[aâ]nic|manuten[cç]|m[aá]quina|equipamento|elevador|locadora/i, "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"],
  [/agro|fazenda|haras|lavoura|jardin|paisag|planta[cç]/i, "M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 19l8-8"],
];

export function brandEmblem(seed: number, text: string, icon: string): string {
  const frame = FRAMES[Math.abs(Math.trunc(seed)) % FRAMES.length] ?? FRAMES[0], glyph = GLYPHS.find(([re]) => re.test(text))?.[1] ?? SAAS_ICONS[icon] ?? SAAS_ICONS["layers"] ?? "";
  return `<span class="nx-mark nx-emblem"><svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="nx-emblem-g" x1="0" y1="0" x2="1" y2="1"><stop class="nx-emblem-a" offset="0"/><stop class="nx-emblem-b" offset="1"/></linearGradient></defs><path d="${frame}" fill="url(#nx-emblem-g)"/><path class="nx-emblem-ring" d="${frame}" transform="translate(24 24) scale(.82) translate(-24 -24)"/><path class="nx-emblem-glyph" d="${glyph}" transform="translate(14.4 14.4) scale(.8)"/></svg></span>`;
}
