/**
 * NEXORA PHOTOREAL ENGINE — 100% NATIVO (ZERO IA EXTERNA)
 * ---------------------------------------------------------------------------
 * Gera EXCLUSIVAMENTE o fundo dos criativos, reproduzindo a linguagem de uma
 * fotografia de ambiente real:
 *
 *  - profundidade em 5 planos (janela → cidade bokeh → ambiente → sujeito → foreground)
 *  - luz volumétrica (shafts), key light de janela, rim light quente, fill frio
 *  - sujeito humano modelado com gradientes de pele, sombreado, cabelo e
 *    contraluz — silhueta cinematográfica, não desenho plano
 *  - laptop com brilho de tela iluminando rosto e mesa
 *  - desfoque seletivo por plano (depth of field), bokeh, halação
 *  - grão de filme, aberração cromática sutil, vinheta e grading
 *
 * Determinístico: a mesma descrição gera a mesma cena; descrições diferentes
 * geram enquadramento, hora do dia e composição diferentes.
 */

import type { ArtDirection, Motif } from "./creative-art-direction.server";

/* ------------------------------- utilidades ------------------------------ */

function seedFrom(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number): () => number {
  let x = seed || 1;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >> 17;
    x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
}

function mix(a: string, b: string, t: number): string {
  const p = (c: string) => {
    const v = c.replace("#", "");
    const n = v.length === 3 ? v.split("").map((d) => d + d).join("") : v;
    return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
  };
  const [r1, g1, b1] = p(a) as [number, number, number];
  const [r2, g2, b2] = p(b) as [number, number, number];
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
}

type Hour = "golden" | "daylight" | "dusk";

export type PhotorealScene = { defs: string; body: string };

/* --------------------------------- cena ---------------------------------- */

export function buildPhotorealBackdrop(
  w: number,
  h: number,
  ad: ArtDirection,
  id: string,
  signature: string,
): PhotorealScene {
  const r = rng(seedFrom(`${signature}|${ad.motif}|${ad.template}`));
  const hour: Hour = (["golden", "daylight", "dusk"] as Hour[])[Math.floor(r() * 3)]!;
  const p = ad.palette;

  const sky = hour === "golden"
    ? ["#ffe6c2", "#f4c58c", "#c88f5f"]
    : hour === "dusk"
      ? ["#cdd8ea", "#9fb0cc", "#5b6b8c"]
      : ["#f7f9fb", "#dfe8f0", "#b9c8d8"];
  const warm = hour === "dusk" ? "#c8d6ff" : "#ffd9a1";
  const wall = mix(p.bg1, "#000000", 0.28);
  const wallLit = mix(p.bg1, warm, 0.16);
  const deskTop = mix(p.bg2, "#000000", 0.34);
  const skin = hour === "dusk" ? "#c79c81" : "#d8a882";
  const skinShade = mix(skin, "#2b1a12", 0.55);
  const hair = mix("#2a1d18", p.bg1, 0.25);

  // enquadramento variável
  const camX = 0.42 + r() * 0.16;          // centro do sujeito
  const horizon = h * (0.66 + r() * 0.05); // linha da mesa
  const winX = w * (0.28 + r() * 0.1);
  const winW = w * (0.66 + r() * 0.1);
  const subjScale = 1.5 + (r() - 0.5) * 0.16;
  const withSubject = subjectMotifs.has(ad.motif);

  /* ------------------------------ DEFS ------------------------------ */
  const defs = `
  <defs>
    <linearGradient id="px_room${id}" x1="0" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stop-color="${wallLit}"/>
      <stop offset="46%" stop-color="${wall}"/>
      <stop offset="100%" stop-color="${mix(p.bg1, "#000000", 0.6)}"/>
    </linearGradient>
    <linearGradient id="px_sky${id}" x1="0.15" y1="0" x2="0.6" y2="1">
      <stop offset="0%" stop-color="${sky[0]}"/>
      <stop offset="52%" stop-color="${sky[1]}"/>
      <stop offset="100%" stop-color="${sky[2]}"/>
    </linearGradient>
    <linearGradient id="px_city${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${mix(sky[2]!, "#ffffff", 0.35)}" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="${mix(sky[2]!, "#101318", 0.55)}" stop-opacity="0.9"/>
    </linearGradient>
    <linearGradient id="px_desk${id}" x1="0.1" y1="0" x2="0.7" y2="1">
      <stop offset="0%" stop-color="${mix(deskTop, warm, 0.22)}"/>
      <stop offset="38%" stop-color="${deskTop}"/>
      <stop offset="100%" stop-color="${mix(deskTop, "#000000", 0.45)}"/>
    </linearGradient>
    <linearGradient id="px_shaft${id}" x1="0.85" y1="0" x2="0.15" y2="1">
      <stop offset="0%" stop-color="${warm}" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="${warm}" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="${warm}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="px_skin${id}" x1="0.85" y1="0.1" x2="0.1" y2="0.9">
      <stop offset="0%" stop-color="${mix(skin, warm, 0.5)}"/>
      <stop offset="42%" stop-color="${skin}"/>
      <stop offset="100%" stop-color="${skinShade}"/>
    </linearGradient>
    <linearGradient id="px_hair${id}" x1="0.9" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="${mix(hair, warm, 0.45)}"/>
      <stop offset="35%" stop-color="${hair}"/>
      <stop offset="100%" stop-color="${mix(hair, "#000000", 0.5)}"/>
    </linearGradient>
    <linearGradient id="px_shirt${id}" x1="0.9" y1="0" x2="0.1" y2="1">
      <stop offset="0%" stop-color="${mix(p.bg2, warm, 0.32)}"/>
      <stop offset="45%" stop-color="${mix(p.bg2, "#000000", 0.35)}"/>
      <stop offset="100%" stop-color="${mix(p.bg1, "#000000", 0.72)}"/>
    </linearGradient>
    <linearGradient id="px_screen${id}" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="#eaf3ff" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0.55"/>
    </linearGradient>
    <radialGradient id="px_key${id}" cx="${Math.round((winX / w) * 100 + 22)}%" cy="18%" r="72%">
      <stop offset="0%" stop-color="${warm}" stop-opacity="0.4"/>
      <stop offset="100%" stop-color="${warm}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="px_screenglow${id}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#dcefff" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="#dcefff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="px_vig${id}" cx="${Math.round(camX * 100)}%" cy="44%" r="78%">
      <stop offset="55%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.62"/>
    </radialGradient>
    <linearGradient id="px_grade${id}" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stop-color="${warm}" stop-opacity="0.1"/>
      <stop offset="60%" stop-color="#0b1220" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#050a12" stop-opacity="0.34"/>
    </linearGradient>
    <filter id="px_far${id}" x="-12%" y="-12%" width="124%" height="124%">
      <feGaussianBlur stdDeviation="${Math.max(6, w * 0.026)}"/>
    </filter>
    <filter id="px_mid${id}" x="-12%" y="-12%" width="124%" height="124%">
      <feGaussianBlur stdDeviation="${Math.max(2.5, w * 0.009)}"/>
    </filter>
    <filter id="px_near${id}" x="-12%" y="-12%" width="124%" height="124%">
      <feGaussianBlur stdDeviation="${Math.max(0.6, w * 0.0022)}"/>
    </filter>
    <filter id="px_fore${id}" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="${Math.max(10, w * 0.045)}"/>
    </filter>
    <filter id="px_bloom${id}" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="${Math.max(8, w * 0.035)}"/>
    </filter>
    <filter id="px_grain${id}" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.55"/></feComponentTransfer>
    </filter>
  </defs>`;

  /* --------------------------- PLANO 1: janela --------------------------- */
  const buildings = Array.from({ length: 9 }, (_, i) => {
    const bx = winX + winW * (i / 9) + winW * 0.01 * r();
    const bw = winW * (0.06 + r() * 0.06);
    const bh = h * (0.16 + r() * 0.3);
    return `<rect x="${bx.toFixed(1)}" y="${(horizon * 0.72 - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="url(#px_city${id})"/>`;
  }).join("");

  const bokeh = Array.from({ length: 22 }, () => {
    const bx = winX + winW * r();
    const by = h * (0.05 + r() * 0.45);
    const br = w * (0.008 + r() * 0.03);
    return `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${br.toFixed(1)}" fill="${mix(warm, "#ffffff", 0.5)}" opacity="${(0.08 + r() * 0.18).toFixed(2)}"/>`;
  }).join("");

  const far = `
  <g filter="url(#px_far${id})">
    <rect x="${winX}" y="${-h * 0.05}" width="${winW}" height="${horizon * 0.98}" fill="url(#px_sky${id})"/>
    ${buildings}
    ${bokeh}
  </g>`;

  /* ------------------- PLANO 2: caixilhos + arquitetura ------------------ */
  const mullions = Array.from({ length: 3 }, (_, i) => {
    const x = winX + winW * (0.3 + i * 0.26);
    return `<rect x="${x.toFixed(1)}" y="${-h * 0.05}" width="${(w * 0.012).toFixed(1)}" height="${(horizon * 0.98).toFixed(1)}" fill="${mix(wall, "#000000", 0.3)}" opacity="0.9"/>`;
  }).join("");

  const mid = `
  <g filter="url(#px_mid${id})">
    <rect width="${w}" height="${h}" fill="url(#px_room${id})" opacity="0.001"/>
    ${mullions}
    <rect x="${winX}" y="${h * 0.3}" width="${winW}" height="${w * 0.014}" fill="${mix(wall, "#000000", 0.25)}" opacity="0.85"/>
    <rect x="${winX - w * 0.02}" y="${-h * 0.05}" width="${w * 0.02}" height="${horizon}" fill="${wall}"/>
    <rect x="${winX + winW}" y="${-h * 0.05}" width="${w * 0.03}" height="${horizon}" fill="${wall}"/>
    <path d="M 0 ${-h * 0.05} L ${winX - w * 0.02} ${-h * 0.05} L ${winX - w * 0.02} ${horizon} L 0 ${horizon + h * 0.03} Z" fill="${mix(wall, "#000000", 0.18)}"/>
    <ellipse cx="${w * 0.12}" cy="${horizon * 0.55}" rx="${w * 0.1}" ry="${h * 0.22}" fill="${warm}" opacity="0.05"/>
  </g>`;

  /* ------------------------ PLANO 3: mesa + luz -------------------------- */
  const desk = `
  <g>
    <path d="M 0 ${horizon} L ${w} ${horizon - h * 0.02} L ${w} ${h} L 0 ${h} Z" fill="url(#px_desk${id})"/>
    <rect x="0" y="${horizon - w * 0.0035}" width="${w}" height="${w * 0.0035}" fill="${mix(warm, "#ffffff", 0.4)}" opacity="0.35"/>
    <path d="M ${w * 0.3} ${horizon} L ${w} ${horizon - h * 0.02} L ${w} ${horizon + h * 0.12} L ${w * 0.25} ${horizon + h * 0.14} Z" fill="${warm}" opacity="0.07" filter="url(#px_bloom${id})"/>
  </g>
  <path d="M ${winX} ${-h * 0.05} L ${w * 1.02} ${-h * 0.05} L ${w * 0.62} ${h} L ${w * 0.02} ${h} Z" fill="url(#px_shaft${id})" filter="url(#px_bloom${id})"/>`;

  /* --------------------------- PLANO 4: sujeito -------------------------- */
  const subject = withSubject ? humanAtDesk(w, h, horizon, camX, subjScale, id, ad, warm) : ambientHero(w, h, horizon, camX, id, ad, warm);

  /* ------------------------- PLANO 5: foreground ------------------------- */
  const leaves = Array.from({ length: 4 }, (_, i) => {
    const lx = i < 2 ? -w * 0.04 + i * w * 0.07 : w * (1.02 - (i - 2) * 0.07);
    const ly = h * (0.12 + r() * 0.5);
    const ls = w * (0.12 + r() * 0.1);
    return `<path d="M ${lx} ${ly} q ${ls * 0.9} ${-ls * 0.5} ${ls * 1.6} ${ls * 0.1} q ${-ls * 0.8} ${ls * 0.7} ${-ls * 1.6} ${-ls * 0.1} z" fill="${mix(p.bg1, "#0d1a12", 0.55)}" opacity="0.5"/>`;
  }).join("");

  const foreground = `
  <g filter="url(#px_fore${id})">${leaves}</g>
  <rect width="${w}" height="${h}" fill="url(#px_key${id})"/>
  <rect width="${w}" height="${h}" fill="url(#px_grade${id})"/>
  <rect width="${w}" height="${h}" fill="url(#px_vig${id})"/>
  <g opacity="0.06" filter="url(#px_near${id})">
    <rect x="-${w * 0.002}" width="${w}" height="${h}" fill="#ff3b30" style="mix-blend-mode:screen"/>
    <rect x="${w * 0.002}" width="${w}" height="${h}" fill="#0a84ff" style="mix-blend-mode:screen"/>
  </g>
  <rect width="${w}" height="${h}" filter="url(#px_grain${id})" opacity="0.13"/>`;

  return { defs, body: `${far}${mid}${desk}${subject}${foreground}` };
}

const subjectMotifs = new Set<Motif>(["person-laptop", "coach-speech", "growth-chart"]);

/* --------------------- sujeito humano com laptop ------------------------- */

function humanAtDesk(
  w: number, h: number, horizon: number, camX: number, scale: number,
  id: string, ad: ArtDirection, warm: string,
): string {
  const cx = w * camX;
  const base = horizon + h * 0.02;
  const u = w * 0.001 * scale; // unidade
  const headR = u * 78;
  const headY = base - u * 300;

  const laptop = `
  <g filter="url(#px_near${id})">
    <path d="M ${cx - u * 250} ${base + u * 34} L ${cx + u * 250} ${base + u * 34} L ${cx + u * 220} ${base + u * 6} L ${cx - u * 220} ${base + u * 6} Z" fill="${mix(ad.palette.bg2, "#000000", 0.25)}"/>
    <path d="M ${cx - u * 205} ${base + u * 4} L ${cx + u * 205} ${base + u * 4} L ${cx + u * 160} ${base - u * 168} L ${cx - u * 160} ${base - u * 168} Z" fill="${mix(ad.palette.bg1, "#000000", 0.45)}"/>
    <path d="M ${cx - u * 148} ${base - u * 10} L ${cx + u * 148} ${base - u * 10} L ${cx + u * 118} ${base - u * 156} L ${cx - u * 118} ${base - u * 156} Z" fill="url(#px_screen${id})" opacity="0.85"/>
    <ellipse cx="${cx}" cy="${base - u * 80}" rx="${u * 320}" ry="${u * 210}" fill="url(#px_screenglow${id})" filter="url(#px_bloom${id})"/>
  </g>`;

  const body = `
  <g filter="url(#px_near${id})">
    <ellipse cx="${cx}" cy="${base + u * 40}" rx="${u * 330}" ry="${u * 40}" fill="#000000" opacity="0.4" filter="url(#px_bloom${id})"/>
    <path d="M ${cx - u * 250} ${base + u * 60}
             q ${u * 20} ${-u * 210} ${u * 130} ${-u * 250}
             q ${u * 120} ${-u * 40} ${u * 240} ${u * 250}
             z" fill="url(#px_shirt${id})"/>
    <path d="M ${cx - u * 205} ${base - u * 40} q ${u * 90} ${-u * 60} ${u * 150} ${u * 30} q ${-u * 40} ${u * 60} ${-u * 150} ${u * 30} z" fill="${mix(ad.palette.bg1, "#000000", 0.6)}" opacity="0.55"/>
    <path d="M ${cx + u * 60} ${base - u * 60} q ${u * 90} ${u * 20} ${u * 96} ${u * 78} q ${-u * 70} ${u * 12} ${-u * 130} ${-u * 30} z" fill="url(#px_skin${id})" opacity="0.95"/>
    <path d="M ${cx - u * 40} ${base - u * 165} q ${u * 40} ${-u * 20} ${u * 78} ${u * 6}" stroke="${warm}" stroke-width="${u * 6}" fill="none" opacity="0.25"/>
  </g>`;

  const head = `
  <g filter="url(#px_near${id})">
    <path d="M ${cx - u * 52} ${headY + headR * 0.9} q ${u * 60} ${u * 60} ${u * 116} 0 l ${u * 10} ${u * 70} l -${u * 136} 0 z" fill="url(#px_skin${id})"/>
    <ellipse cx="${cx + u * 6}" cy="${headY}" rx="${headR * 0.86}" ry="${headR}" fill="url(#px_skin${id})"/>
    <path d="M ${cx - headR * 0.9} ${headY - headR * 0.1}
             q ${headR * 0.1} ${-headR * 1.35} ${headR * 1.05} ${-headR * 1.2}
             q ${headR * 1.0} ${headR * 0.1} ${headR * 0.82} ${headR * 1.15}
             q ${-headR * 0.2} ${-headR * 0.72} ${-headR * 0.92} ${-headR * 0.66}
             q ${-headR * 0.72} ${headR * 0.04} ${-headR * 0.95} ${headR * 0.71} z"
          fill="url(#px_hair${id})"/>
    <path d="M ${cx + headR * 0.68} ${headY - headR * 0.62} q ${headR * 0.24} ${headR * 0.8} ${-headR * 0.06} ${headR * 1.4}" stroke="${mix(warm, "#ffffff", 0.35)}" stroke-width="${u * 7}" fill="none" opacity="0.55" filter="url(#px_bloom${id})"/>
    <ellipse cx="${cx - headR * 0.26}" cy="${headY + headR * 0.06}" rx="${headR * 0.14}" ry="${headR * 0.07}" fill="#3b2a22" opacity="0.85"/>
    <ellipse cx="${cx + headR * 0.32}" cy="${headY + headR * 0.02}" rx="${headR * 0.13}" ry="${headR * 0.065}" fill="#3b2a22" opacity="0.85"/>
    <path d="M ${cx - headR * 0.42} ${headY - headR * 0.16} q ${headR * 0.18} ${-headR * 0.12} ${headR * 0.34} ${-headR * 0.01}" stroke="${mix("#3b2a22", "#000", 0.2)}" stroke-width="${u * 5}" fill="none" opacity="0.6"/>
    <path d="M ${cx + headR * 0.18} ${headY - headR * 0.2} q ${headR * 0.18} ${-headR * 0.1} ${headR * 0.32} ${headR * 0.02}" stroke="${mix("#3b2a22", "#000", 0.2)}" stroke-width="${u * 5}" fill="none" opacity="0.6"/>
    <path d="M ${cx + headR * 0.02} ${headY + headR * 0.12} q ${headR * 0.1} ${headR * 0.2} -${headR * 0.04} ${headR * 0.26}" stroke="${mix("#8a5c42", "#000", 0.25)}" stroke-width="${u * 4}" fill="none" opacity="0.45"/>
    <path d="M ${cx - headR * 0.14} ${headY + headR * 0.52} q ${headR * 0.2} ${headR * 0.16} ${headR * 0.4} -${headR * 0.02}" stroke="${mix("#7a4436", "#000", 0.2)}" stroke-width="${u * 5}" fill="none" opacity="0.5"/>
    <ellipse cx="${cx}" cy="${headY + headR * 0.42}" rx="${headR * 0.7}" ry="${headR * 0.5}" fill="#dcefff" opacity="0.1" filter="url(#px_bloom${id})"/>
  </g>`;

  return `${body}${head}${laptop}`;
}

/* ------------------ cena sem pessoa (produto / abstrato) ----------------- */

function ambientHero(
  w: number, h: number, horizon: number, camX: number,
  id: string, ad: ArtDirection, warm: string,
): string {
  const cx = w * camX;
  const u = w * 0.001;
  return `
  <g filter="url(#px_near${id})">
    <ellipse cx="${cx}" cy="${horizon + h * 0.04}" rx="${u * 300}" ry="${u * 44}" fill="#000000" opacity="0.38" filter="url(#px_bloom${id})"/>
    <rect x="${cx - u * 150}" y="${horizon - u * 300}" width="${u * 300}" height="${u * 320}" rx="${u * 26}" fill="url(#px_shirt${id})"/>
    <rect x="${cx - u * 150}" y="${horizon - u * 300}" width="${u * 44}" height="${u * 320}" rx="${u * 22}" fill="${warm}" opacity="0.16"/>
    <ellipse cx="${cx}" cy="${horizon - u * 150}" rx="${u * 330}" ry="${u * 250}" fill="url(#px_screenglow${id})" filter="url(#px_bloom${id})"/>
  </g>`;
}
