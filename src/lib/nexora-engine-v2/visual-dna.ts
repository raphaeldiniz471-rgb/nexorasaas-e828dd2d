/**
 * DNA Visual (puro, determinístico): marca + prompt → identidade própria do app.
 * Mesma entrada = mesmo DNA; marcas diferentes = combinação diferente
 * (fonte × cantos × superfície × topologia × tom). Ergonomia (barra inferior,
 * área de toque, contraste) nunca varia.
 */
export type Topology = "hero-first" | "focus-runner" | "bento" | "timeline";
export type Surface = "flat" | "elevated" | "glass";
export type FontPair = { name: string; family: string; css: string };
export type VisualDna = { seed: number; hue: number; font: FontPair; radius: number; surface: Surface; topology: Topology; signature: string };

export const FONTS: FontPair[] = [
  { name: "manrope", family: "Manrope:wght@400;700;800", css: "Manrope" },
  { name: "outfit", family: "Outfit:wght@400;600;800", css: "Outfit" },
  { name: "jakarta", family: "Plus+Jakarta+Sans:wght@400;700;800", css: "'Plus Jakarta Sans'" },
  { name: "space", family: "Space+Grotesk:wght@400;600;700", css: "'Space Grotesk'" },
  { name: "sora", family: "Sora:wght@400;600;800", css: "Sora" },
  { name: "fraunces", family: "Fraunces:opsz,wght@9..144,500;9..144,800", css: "Fraunces" },
];
export const RADII = [8, 14, 22];
export const SURFACES: Surface[] = ["flat", "elevated", "glass"];
export const TOPOLOGIES: Topology[] = ["hero-first", "focus-runner", "bento", "timeline"];

/** FNV-1a 32 bits. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

const norm = (s: string) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

/** Afinidades por intenção: o prompt puxa o DNA, o hash desempata. */
function bias(p: string) {
  const t: Topology[] = [], f: string[] = [];
  if (/\b(treino|forca|crossfit|musculacao|atleta|corrida)\b/.test(p)) { t.push("focus-runner"); f.push("space", "sora"); }
  if (/\b(pele|skincare|beleza|spa|bem-estar|yoga|pilates|medita)/.test(p)) { t.push("hero-first"); f.push("fraunces", "jakarta"); }
  if (/\b(financ|gasto|orcamento|metrica|dieta|macro|nutri)/.test(p)) { t.push("bento"); f.push("outfit", "manrope"); }
  if (/\b(estud|concurso|enem|habito|rotina|cronograma|reabilit|fisio)/.test(p)) { t.push("timeline"); f.push("jakarta", "manrope"); }
  return { t, f };
}

export function visualDna(brand: string, prompt = ""): VisualDna {
  const b = norm(brand), p = norm(prompt);
  const seed = hash(`${b}|${p}`), sb = hash(b || p);
  const { t, f } = bias(p);
  const pick = <T,>(pool: T[], bucket: T[], shift: number): T => {
    const x = (sb >>> shift) & 0xff;
    return bucket.length && x % 3 !== 0 ? bucket[x % bucket.length] : pool[x % pool.length];
  };
  const fname = pick(FONTS.map((x) => x.name), f, 0);
  const font = FONTS.find((x) => x.name === fname)!;
  const radius = RADII[((sb >>> 8) & 0xff) % RADII.length];
  const surface = SURFACES[((sb >>> 12) & 0xff) % SURFACES.length];
  const topology = pick(TOPOLOGIES, t, 16);
  const hue = (sb % 360 + ((seed >>> 20) % 7)) % 360;
  return { seed, hue, font, radius, surface, topology, signature: `${font.name}/${radius}/${surface}/${topology}/${hue}` };
}

/** Variáveis/regras CSS do DNA. Só aparência: tamanhos de toque e nav ficam intactos. */
export function dnaCss(d: VisualDna, light: boolean): string {
  const r = d.radius, h = d.hue;
  const bg = light ? `oklch(0.975 0.006 ${h})` : `oklch(0.17 0.014 ${h})`;
  const card = light ? `oklch(1 0 0)` : `oklch(0.215 0.018 ${h})`;
  const sf = d.surface === "elevated" ? `box-shadow:0 8px 24px oklch(0 0 0 / ${light ? 0.08 : 0.35});border-color:transparent`
    : d.surface === "glass" ? `background:color-mix(in oklab,var(--card) 78%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)` : "";
  return `:root{--bg:${bg};--card:${card};--r:${r}px;--ff:${d.font.css},system-ui,sans-serif}
body{font-family:var(--ff)}.m-card,.m-task,.m-opt{border-radius:var(--r)}.m-hero{border-radius:calc(var(--r) + 4px)}
.m-btn,.m-in,.m-days button{border-radius:calc(var(--r) * .75)}.m-ck{border-radius:calc(var(--r) * .45)}
.m-card,.m-task{${sf}}h1,h2,.m-hero strong,.m-ses strong{letter-spacing:${d.font.name === "space" || d.font.name === "sora" ? "-.02em" : "0"}}`;
}
