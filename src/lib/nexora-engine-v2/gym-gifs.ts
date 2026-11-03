// Casa o nome de um exercício do prompt com o GIF real do acervo (puro).
import { GIF_BASE, GYM_GIFS } from "./gym-gifs-data";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ");
const STOP = new Set(["com", "de", "da", "do", "na", "no", "em", "e", "a", "o", "x", "series", "reps", "kg"]);
const toks = (s: string) => norm(s).split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w));
const INDEX = Object.entries(GYM_GIFS).map(([n, p]) => ({ t: toks(n.replace(/^\S{15,}\s+/, "")), p }));

/** URL do GIF do exercício ou null quando nenhum casa com segurança (≥2 palavras ou nome exato de 1 palavra). */
export function findGif(name: string): string | null {
  const q = toks(name);
  if (!q.length) return null;
  let best: { s: number; p: string; n: number } | null = null;
  for (const e of INDEX) {
    const hit = q.filter((w) => e.t.includes(w)).length;
    if (!hit) continue;
    const s = hit / Math.max(q.length, e.t.length);
    if (!best || s > best.s) best = { s, p: e.p, n: hit };
  }
  if (!best || (best.n < 2 && best.s < 1) || best.s < 0.5) return null;
  return GIF_BASE + best.p;
}

export const isGymPrompt = (p: string) => /academia|muscula[cç][aã]o|treino|fitness|crossfit|personal/i.test(p);
