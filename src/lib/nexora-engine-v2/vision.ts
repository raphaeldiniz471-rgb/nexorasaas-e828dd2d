/**
 * NEXORA V2 — Leitor visual determinístico (sem IA externa).
 * Decodifica a imagem anexada (JPEG/PNG) e mede pixels reais para extrair um
 * Blueprint: paleta, faixa superior, tipo de abertura (foto de fundo total,
 * dividida ou lisa), alinhamento do texto e tema claro/escuro.
 * Nada é inventado: cada campo vem de uma medida e traz a sua confiança.
 */
import jpeg from "jpeg-js";
import { decode as decodePng } from "fast-png";

export type Rgb = [number, number, number];
export type Blueprint = {
  width: number;
  height: number;
  theme: "light" | "dark";
  palette: { bg: string; fg: string; primary: string; accent: string };
  topbar: { present: boolean; color: string | null };
  hero: { kind: "full-bleed" | "split" | "plain"; align: "center" | "left"; mediaSide: "left" | "right" | null; overlayDark: boolean };
  confidence: number;
};
type Img = { w: number; h: number; px: Uint8Array | Uint8ClampedArray | Uint16Array; ch: number };

const hex = ([r, g, b]: Rgb) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const lum = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sat = ([r, g, b]: Rgb) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; };

export function decodeImage(bytes: Uint8Array): Img | null {
  try {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      const d = jpeg.decode(bytes, { useTArray: true, maxMemoryUsageInMB: 256 });
      return { w: d.width, h: d.height, px: d.data, ch: 4 };
    }
    if (bytes[0] === 0x89 && bytes[1] === 0x50) {
      const d = decodePng(bytes);
      return { w: d.width, h: d.height, px: d.data, ch: d.channels };
    }
  } catch { /* imagem inválida */ }
  return null;
}

export function dataUrlToBytes(url: string): Uint8Array | null {
  const m = /^data:[^;]+;base64,(.+)$/.exec(url);
  if (!m) return null;
  const bin = atob(m[1]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function at(img: Img, x: number, y: number): Rgb {
  const i = (y * img.w + x) * img.ch;
  const k = img.px instanceof Uint16Array ? 1 / 257 : 1;
  return img.ch >= 3 ? [img.px[i] * k, img.px[i + 1] * k, img.px[i + 2] * k] : [img.px[i] * k, img.px[i] * k, img.px[i] * k];
}

/** Estatística de um retângulo amostrado: cor média, desvio de luminância, fração de pixels claros e centróide deles. */
function region(img: Img, x0: number, y0: number, x1: number, y1: number) {
  const sx = Math.max(1, Math.floor((x1 - x0) / 40)), sy = Math.max(1, Math.floor((y1 - y0) / 40));
  let n = 0, r = 0, g = 0, b = 0, l = 0, l2 = 0, bright = 0, bx = 0;
  for (let y = y0; y < y1; y += sy) for (let x = x0; x < x1; x += sx) {
    const c = at(img, x, y); const L = lum(c);
    n++; r += c[0]; g += c[1]; b += c[2]; l += L; l2 += L * L;
    if (L > 225) { bright++; bx += (x - x0) / Math.max(1, x1 - x0); }
  }
  const mean = l / n;
  return { color: [r / n, g / n, b / n] as Rgb, mean, sd: Math.sqrt(Math.max(0, l2 / n - mean * mean)), bright: bright / n, bx: bright ? bx / bright : 0.5 };
}

function palette(img: Img) {
  const bins = new Map<number, { n: number; c: [number, number, number] }>();
  const step = Math.max(1, Math.floor(Math.sqrt((img.w * img.h) / 20000)));
  for (let y = 0; y < img.h; y += step) for (let x = 0; x < img.w; x += step) {
    const c = at(img, x, y); const key = ((c[0] >> 4) << 8) | ((c[1] >> 4) << 4) | (c[2] >> 4);
    const e = bins.get(key) ?? { n: 0, c: [0, 0, 0] }; e.n++; e.c[0] += c[0]; e.c[1] += c[1]; e.c[2] += c[2]; bins.set(key, e);
  }
  const list = [...bins.values()].map((e) => ({ n: e.n, c: [e.c[0] / e.n, e.c[1] / e.n, e.c[2] / e.n] as Rgb })).sort((a, b) => b.n - a.n);
  const total = list.reduce((s, e) => s + e.n, 0);
  const bg = list[0].c;
  const fg = list.find((e) => Math.abs(lum(e.c) - lum(bg)) > 120)?.c ?? (lum(bg) > 128 ? [17, 24, 39] : [255, 255, 255]);
  // Destaque = cor saturada mais presente (≥0.3% da imagem): botões e marcas.
  const vivid = list.filter((e) => sat(e.c) > 0.45 && lum(e.c) > 40 && e.n / total > 0.003);
  const accent = vivid[0]?.c ?? fg;
  const primary = list.find((e) => sat(e.c) > 0.25 && lum(e.c) < 110 && e.n / total > 0.01)?.c ?? (lum(bg) > 128 ? fg : bg);
  return { bg: hex(bg), fg: hex(fg as Rgb), primary: hex(primary), accent: hex(accent), bgLum: lum(bg) };
}

export function analyzeLayoutImage(bytes: Uint8Array): Blueprint | null {
  const img = decodeImage(bytes);
  if (!img || img.w < 64 || img.h < 64) return null;
  const { w, h } = img;
  const pal = palette(img);
  // Faixas horizontais de 2% da altura
  const bh = Math.max(2, Math.floor(h * 0.02));
  const bands: ReturnType<typeof region>[] = [];
  for (let y = 0; y + bh <= h; y += bh) bands.push(region(img, 0, y, w, y + bh));

  // FAIXA SUPERIOR: banda lisa e escura/colorida nos primeiros 15%, seguida de banda mais clara.
  let topbar: Blueprint["topbar"] = { present: false, color: null };
  const lim = Math.ceil(bands.length * 0.15);
  for (let i = 0; i < lim - 1; i++) {
    const a = bands[i], nx = bands[i + 1];
    if (a.mean < 90 && a.sd < 45 && nx.mean - a.mean > 60) { topbar = { present: true, color: hex(a.color) }; break; }
  }

  // ABERTURA: maior sequência de bandas "foto" (alto desvio) nos primeiros 70%.
  let best = { s: -1, e: -1 }, cur = -1;
  const top70 = Math.floor(bands.length * 0.7);
  for (let i = 0; i <= top70; i++) {
    const photo = i < top70 && bands[i].sd > 28;
    if (photo && cur < 0) cur = i;
    if (!photo && cur >= 0) { if (i - cur > best.e - best.s) best = { s: cur, e: i }; cur = -1; }
  }
  let hero: Blueprint["hero"] = { kind: "plain", align: "center", mediaSide: null, overlayDark: false };
  let conf = 0.5;
  if (best.s >= 0 && best.e - best.s >= 6) {
    const y0 = best.s * bh, y1 = best.e * bh;
    const L = region(img, 0, y0, Math.floor(w / 2), y1), R = region(img, Math.floor(w / 2), y0, w, y1), all = region(img, 0, y0, w, y1);
    const photoL = L.sd > 28, photoR = R.sd > 28;
    if (photoL && photoR) {
      hero = { kind: "full-bleed", align: Math.abs(all.bx - 0.5) < 0.12 ? "center" : "left", mediaSide: null, overlayDark: all.mean < 110 };
      conf = 0.8;
    } else if (photoL !== photoR) {
      hero = { kind: "split", align: "left", mediaSide: photoL ? "left" : "right", overlayDark: false };
      conf = 0.75;
    }
  }
  return {
    width: w, height: h, theme: pal.bgLum < 110 ? "dark" : "light",
    palette: { bg: pal.bg, fg: pal.fg, primary: topbar.color ?? pal.primary, accent: pal.accent },
    topbar, hero, confidence: conf,
  };
}
