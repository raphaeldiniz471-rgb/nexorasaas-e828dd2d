/**
 * NEXORA NATIVE COMPOSITOR
 * ---------------------------------------------------------------------------
 * Renderização 100% nativa e determinística — ZERO chamadas de IA, zero
 * provedores externos, zero bloqueio de produção.
 *
 * - Foto: pôster vetorial de alta resolução (SVG) composto pelo cérebro.
 * - Vídeo: criativo em movimento (SVG animado / SMIL) com cenas, legendas
 *   e CTA sincronizados na linha do tempo — reproduz em qualquer navegador.
 *
 * Tudo é gerado em memória, em milissegundos.
 */

import type { RenderSpec } from "./render-pipeline.server";

const enc = new TextEncoder();

export function svgToBytes(svg: string): Uint8Array {
  return enc.encode(svg);
}

function dims(spec: RenderSpec): { w: number; h: number } {
  const [w, h] = spec.resolution.split("x").map((n) => Number(n) || 1080);
  return { w: w!, h: h! };
}

/** Paleta determinística derivada do texto (sem IA, sempre estável). */
function palette(seed: string): { a: string; b: string; accent: string } {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const h = hash % 360;
  return {
    a: `hsl(${h} 78% 12%)`,
    b: `hsl(${(h + 42) % 360} 82% 30%)`,
    accent: `hsl(${(h + 190) % 360} 92% 62%)`,
  };
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Quebra o texto em linhas para caber na largura do criativo. */
function wrap(text: string, perLine: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > perLine) {
      lines.push(cur.trim());
      cur = w;
      if (lines.length === maxLines) break;
    } else cur = `${cur} ${w}`;
  }
  if (cur.trim() && lines.length < maxLines) lines.push(cur.trim());
  return lines;
}

function backdrop(w: number, h: number, p: ReturnType<typeof palette>, id: string): string {
  return `
  <defs>
    <linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.a}"/>
      <stop offset="100%" stop-color="${p.b}"/>
    </linearGradient>
    <radialGradient id="glow${id}" cx="50%" cy="30%" r="70%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg${id})"/>
  <rect width="${w}" height="${h}" fill="url(#glow${id})"/>
  <g opacity="0.18" stroke="${p.accent}" stroke-width="${Math.max(1, w / 900)}" fill="none">
    <circle cx="${w * 0.82}" cy="${h * 0.18}" r="${w * 0.30}"/>
    <circle cx="${w * 0.18}" cy="${h * 0.86}" r="${w * 0.38}"/>
  </g>`;
}

/** Pôster estático de alta resolução. */
export function composePoster(spec: RenderSpec): string {
  const { w, h } = dims(spec);
  const p = palette(spec.branding.title + spec.branding.cta);
  const titleSize = Math.round(w * 0.085);
  const subSize = Math.round(w * 0.038);
  const title = wrap(spec.branding.title, 24, 3);
  const sub = wrap(spec.scenes[0]?.onScreenText ?? spec.scenes[0]?.visual ?? "", 44, 3);
  const startY = h * 0.42 - (title.length - 1) * titleSize * 0.6;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Inter, Helvetica, Arial, sans-serif">
${backdrop(w, h, p, "p")}
  <g fill="#ffffff" text-anchor="middle">
    ${title.map((l, i) => `<text x="${w / 2}" y="${startY + i * titleSize * 1.14}" font-size="${titleSize}" font-weight="800" letter-spacing="-${titleSize * 0.02}">${esc(l)}</text>`).join("\n    ")}
    ${sub.map((l, i) => `<text x="${w / 2}" y="${startY + title.length * titleSize * 1.14 + 20 + i * subSize * 1.35}" font-size="${subSize}" opacity="0.82">${esc(l)}</text>`).join("\n    ")}
  </g>
  <g>
    <rect x="${w * 0.5 - w * 0.34}" y="${h * 0.8}" rx="${w * 0.035}" width="${w * 0.68}" height="${w * 0.115}" fill="${p.accent}"/>
    <text x="${w / 2}" y="${h * 0.8 + w * 0.078}" font-size="${Math.round(w * 0.042)}" font-weight="700" fill="#0b0b12" text-anchor="middle">${esc(spec.branding.cta)}</text>
  </g>
</svg>`;
}

/** Criativo em movimento — cenas animadas, legendas e CTA na timeline. */
export function composeMotion(spec: RenderSpec): string {
  const { w, h } = dims(spec);
  const p = palette(spec.branding.title + spec.branding.cta);
  const total = Math.max(1, spec.duration);
  let t = 0;
  const scenes = spec.scenes.map((s) => {
    const begin = t;
    t += s.duration;
    return { s, begin, dur: s.duration };
  });

  const titleSize = Math.round(w * 0.072);
  const capSize = Math.round(w * 0.036);

  const layers = scenes.map(({ s, begin, dur }, i) => {
    const lines = wrap(s.onScreenText || s.visual, 26, 3);
    const y = h * 0.44;
    return `
  <g opacity="0">
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.86;1"
      begin="${begin}s" dur="${dur}s" fill="remove" repeatCount="1"/>
    <animateTransform attributeName="transform" type="translate" additive="sum"
      values="0,${h * 0.03};0,0" begin="${begin}s" dur="${Math.min(0.8, dur / 2)}s" fill="freeze"/>
    ${lines.map((l, k) => `<text x="${w / 2}" y="${y + k * titleSize * 1.15}" font-size="${titleSize}" font-weight="800" fill="#fff" text-anchor="middle">${esc(l)}</text>`).join("\n    ")}
    <text x="${w / 2}" y="${h * 0.62}" font-size="${capSize}" fill="#fff" opacity="0.8" text-anchor="middle">${esc(wrap(s.narration || "", 52, 1)[0] ?? "")}</text>
    <text x="${w / 2}" y="${h * 0.1}" font-size="${Math.round(w * 0.028)}" fill="${p.accent}" text-anchor="middle" letter-spacing="4">CENA ${i + 1}/${scenes.length}</text>
  </g>`;
  }).join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Inter, Helvetica, Arial, sans-serif">
${backdrop(w, h, p, "m")}
  <g>
    <circle cx="${w * 0.5}" cy="${h * 0.28}" r="${w * 0.22}" fill="${p.accent}" opacity="0.14">
      <animate attributeName="r" values="${w * 0.20};${w * 0.26};${w * 0.20}" dur="${Math.max(4, total / 2)}s" repeatCount="indefinite"/>
    </circle>
  </g>
${layers}
  <g opacity="0">
    <animate attributeName="opacity" values="0;1" begin="${Math.max(0, total - 2.2)}s" dur="0.6s" fill="freeze"/>
    <rect x="${w * 0.5 - w * 0.34}" y="${h * 0.78}" rx="${w * 0.035}" width="${w * 0.68}" height="${w * 0.115}" fill="${p.accent}"/>
    <text x="${w / 2}" y="${h * 0.78 + w * 0.078}" font-size="${Math.round(w * 0.042)}" font-weight="700" fill="#0b0b12" text-anchor="middle">${esc(spec.branding.cta)}</text>
  </g>
  <rect x="0" y="${h - Math.max(6, h * 0.006)}" width="0" height="${Math.max(6, h * 0.006)}" fill="${p.accent}">
    <animate attributeName="width" from="0" to="${w}" dur="${total}s" fill="freeze"/>
  </rect>
</svg>`;
}
