/**
 * NEXORA PHOTOREAL ENGINE — 100% NATIVO (ZERO IA EXTERNA)
 * ---------------------------------------------------------------------------
 * Gera EXCLUSIVAMENTE o fundo dos criativos reproduzindo a linguagem de uma
 * fotografia real de ambiente corporativo:
 *
 *  - câmera lateral (perfil 3/4) com sujeito no terço esquerdo em contraluz
 *  - janela panorâmica à direita com caixilhos, cidade desfocada e bokeh
 *  - mesa em perspectiva, laptop em 3/4 com brilho de tela
 *  - planta de ambiente e folhagem de foreground fora de foco
 *  - profundidade real (4 níveis de desfoque), rim light quente, grading
 *    escuro/quente, halação, aberração cromática e grão de filme
 *
 * Determinístico: mesma descrição => mesma cena.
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

const subjectMotifs = new Set<Motif>(["person-laptop", "coach-speech", "growth-chart"]);

/* --------------------------------- cena ---------------------------------- */

export function buildPhotorealBackdrop(
  w: number,
  h: number,
  ad: ArtDirection,
  id: string,
  signature: string,
): PhotorealScene {
  const r = rng(seedFrom(`${signature}|${ad.motif}|${ad.template}`));
  const rz = ad.realism;
  const hour: Hour = rz?.hour ?? (["golden", "daylight", "dusk"] as Hour[])[Math.floor(r() * 3)]!;
  const D = rz?.depth ?? 1;          // profundidade / bokeh
  const BLOOM = rz?.bloom ?? 1;      // halação
  const CHROMA = rz?.chroma ?? 1;    // aberração de lente
  const VIG = rz?.vignette ?? 1;     // vinheta
  const CONTRAST = rz?.contrast ?? 1;
  const RIM = rz?.rimLight ?? 1;
  const GRAIN = rz?.grain ?? 0.12;
  const forbidden = (rz?.forbidden ?? []).join(" ");
  const noPeople = /pessoa|people|person|human|rosto|face/.test(forbidden);
  const noText = /texto|text|typography/.test(forbidden);
  const p = ad.palette;

  const sky = hour === "golden"
    ? ["#f3ddc0", "#f7e2c2", "#d9b48a"]
    : hour === "dusk"
      ? ["#e2e9f4", "#b9c6dc", "#7d8CA8"]
      : ["#dfe7ef", "#f0f4f8", "#c8d4de"];
  const warm = hour === "dusk" ? "#c3d2f2" : "#ffc27a";
  const wall = mix(p.bg1, "#04060a", 0.7);
  const wallLit = mix(p.bg1, warm, 0.1);
  const deskTop = mix(p.bg2, "#05070a", 0.42);
  const skin = hour === "dusk" ? "#b9906f" : "#c69672";
  const hair = mix("#241812", warm, 0.1);

  /* enquadramento: sujeito no terço esquerdo, janela à direita */
  const camX = 0.30 + r() * 0.05;             // centro da cabeça
  const deskR = h * (0.70 + r() * 0.03);      // borda da mesa (direita)
  const deskL = deskR + h * 0.09;             // borda da mesa (esquerda, mais baixa)
  const winX = w * (0.34 + r() * 0.05);
  const sill = h * (0.80);
  const headR = w * (0.098 + r() * 0.01);
  const headX = w * camX;
  const headY = h * (0.30 + r() * 0.03);
  const withSubject = subjectMotifs.has(ad.motif) && !noPeople;

  /* ------------------------------- DEFS -------------------------------- */
  const defs = `
  <defs>
    <linearGradient id="px_sky${id}" x1="0.5" y1="0" x2="0.35" y2="1">
      <stop offset="0%" stop-color="${sky[0]}"/>
      <stop offset="50%" stop-color="${sky[1]}"/>
      <stop offset="100%" stop-color="${sky[2]}"/>
    </linearGradient>
    <linearGradient id="px_city${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${mix(sky[2]!, "#ffffff", 0.35)}" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="${mix(sky[2]!, "#0d1218", 0.62)}" stop-opacity="0.95"/>
    </linearGradient>
    <linearGradient id="px_wall${id}" x1="0" y1="0" x2="1" y2="0.8">
      <stop offset="0%" stop-color="${mix(wall, "#000000", 0.35)}"/>
      <stop offset="70%" stop-color="${wall}"/>
      <stop offset="100%" stop-color="${wallLit}"/>
    </linearGradient>
    <linearGradient id="px_desk${id}" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${mix(deskTop, warm, 0.34)}"/>
      <stop offset="40%" stop-color="${mix(deskTop, warm, 0.1)}"/>
      <stop offset="100%" stop-color="${mix(deskTop, "#000000", 0.55)}"/>
    </linearGradient>
    <linearGradient id="px_skin${id}" x1="1" y1="0.05" x2="0.1" y2="0.9">
      <stop offset="0%" stop-color="${mix(skin, warm, 0.2)}"/>
      <stop offset="12%" stop-color="${mix(skin, "#0a0605", 0.72)}"/>
      <stop offset="55%" stop-color="${mix(skin, "#000000", 0.88)}"/>
      <stop offset="100%" stop-color="#05060a"/>
    </linearGradient>
    <linearGradient id="px_hair${id}" x1="0.9" y1="0" x2="0.15" y2="1">
      <stop offset="0%" stop-color="${mix(hair, warm, 0.3)}"/>
      <stop offset="14%" stop-color="${mix(hair, "#000000", 0.7)}"/>
      <stop offset="100%" stop-color="#05070a"/>
    </linearGradient>
    <linearGradient id="px_shirt${id}" x1="0.95" y1="0" x2="0.15" y2="1">
      <stop offset="0%" stop-color="${mix(p.bg2, warm, 0.22)}"/>
      <stop offset="35%" stop-color="${mix(p.bg2, "#000000", 0.55)}"/>
      <stop offset="100%" stop-color="#05070a"/>
    </linearGradient>
    <linearGradient id="px_screen${id}" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stop-color="#eef4fa"/>
      <stop offset="100%" stop-color="${mix("#dfe9f4", p.accent, 0.12)}"/>
    </linearGradient>
    <linearGradient id="px_metal${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${mix("#8e9aa6", warm, 0.25)}"/>
      <stop offset="60%" stop-color="#39414b"/>
      <stop offset="100%" stop-color="#161a20"/>
    </linearGradient>
    <linearGradient id="px_shaft${id}" x1="0.9" y1="0" x2="0.1" y2="1">
      <stop offset="0%" stop-color="${warm}" stop-opacity="0.16"/>
      <stop offset="60%" stop-color="${warm}" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="${warm}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="px_key${id}" cx="78%" cy="22%" r="70%">
      <stop offset="0%" stop-color="${warm}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="${warm}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="px_glow${id}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#e9f4ff" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#e9f4ff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="px_vig${id}" cx="62%" cy="40%" r="82%">
      <stop offset="38%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="${(0.8 * VIG).toFixed(2)}"/>
    </radialGradient>
    <linearGradient id="px_grade${id}" x1="0.9" y1="0" x2="0.1" y2="1">
      <stop offset="0%" stop-color="${warm}" stop-opacity="${(0.14 * BLOOM).toFixed(2)}"/>
      <stop offset="45%" stop-color="#0a0f16" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#04070c" stop-opacity="${(0.62 * CONTRAST).toFixed(2)}"/>
    </linearGradient>
    <filter id="px_far${id}" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="${(w * 0.011 * D).toFixed(2)}"/>
    </filter>
    <filter id="px_mid${id}" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="${(w * 0.0035 * D).toFixed(2)}"/>
    </filter>
    <filter id="px_near${id}" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="${(w * 0.0016 * D).toFixed(2)}"/>
    </filter>
    <filter id="px_fore${id}" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="${(w * 0.035 * D).toFixed(2)}"/>
    </filter>
    <filter id="px_bloom${id}" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="${(w * 0.028 * BLOOM).toFixed(2)}"/>
    </filter>
    <filter id="px_soft${id}" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="${(w * 0.004).toFixed(2)}"/>
    </filter>
    <filter id="px_grain${id}" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope="${(0.5 * (GRAIN / 0.12)).toFixed(2)}"/></feComponentTransfer>
    </filter>
  </defs>`;

  /* ------------------ PLANO 1: exterior (janela, cidade) ----------------- */
  const buildings = Array.from({ length: 10 }, (_, i) => {
    const bx = winX + (w - winX) * (i / 10) + (w - winX) * 0.02 * r();
    const bw = (w - winX) * (0.07 + r() * 0.08);
    const bh = h * (0.12 + r() * 0.32);
    return `<rect x="${bx.toFixed(1)}" y="${(sill - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="url(#px_city${id})"/>`;
  }).join("");

  const bokeh = Array.from({ length: 26 }, () => {
    const bx = winX + (w - winX) * r();
    const by = h * (0.04 + r() * 0.6);
    const br = w * (0.006 + r() * 0.024);
    return `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${br.toFixed(1)}" fill="${mix(warm, "#ffffff", 0.6)}" opacity="${(0.05 + r() * 0.14).toFixed(2)}"/>`;
  }).join("");

  const far = `
  <g filter="url(#px_far${id})">
    <rect x="${winX - w * 0.02}" y="${-h * 0.05}" width="${w * 1.08 - winX}" height="${sill + h * 0.05}" fill="url(#px_sky${id})"/>
    ${buildings}
    ${bokeh}
    <rect x="${winX}" y="${sill - h * 0.02}" width="${w}" height="${h * 0.06}" fill="${mix(sky[2]!, "#ffffff", 0.2)}" opacity="0.3"/>
  </g>`;

  /* ---------------- PLANO 2: arquitetura (parede, caixilhos) ------------- */
  const mulX = [0.0, 0.34, 0.68, 1.0].map((t) => winX + (w * 1.02 - winX) * t);
  const mullions = mulX.map((x) =>
    `<rect x="${(x - w * 0.008).toFixed(1)}" y="${(-h * 0.05).toFixed(1)}" width="${(w * 0.016).toFixed(1)}" height="${(sill + h * 0.05).toFixed(1)}" fill="#0a0d12" opacity="0.92"/>`
  ).join("");

  const mid = `
  <g filter="url(#px_mid${id})">
    <rect x="${-w * 0.02}" y="${-h * 0.05}" width="${winX + w * 0.02}" height="${h * 1.1}" fill="url(#px_wall${id})"/>
    <rect x="${winX - w * 0.03}" y="${-h * 0.05}" width="${w * 0.035}" height="${h * 1.1}" fill="${mix(wall, "#000000", 0.3)}"/>
    <rect x="${winX - w * 0.075}" y="${-h * 0.05}" width="${w * 0.05}" height="${h * 1.1}" fill="${mix(wall, warm, 0.12)}" opacity="0.35" filter="url(#px_soft${id})"/>
    ${mullions}
    <rect x="${winX}" y="${h * 0.30}" width="${w}" height="${w * 0.012}" fill="${mix(wall, "#000000", 0.1)}" opacity="0.9"/>
    <rect x="${winX}" y="${sill - w * 0.02}" width="${w}" height="${w * 0.03}" fill="${mix(p.bg2, warm, 0.25)}" opacity="0.9"/>
  </g>`;

  /* ------------------- PLANO 3: planta + mesa + luz ---------------------- */
  const plant = plantCluster(w, h, winX + (w - winX) * 0.34, deskR + h * 0.01, w * 0.115, id, r);

  const desk = `
  <g filter="url(#px_mid${id})">${plant}</g>
  <g>
    <path d="M ${-w * 0.02} ${deskL} L ${w * 1.02} ${deskR} L ${w * 1.02} ${h * 1.02} L ${-w * 0.02} ${h * 1.02} Z" fill="url(#px_desk${id})"/>
    <path d="M ${-w * 0.02} ${deskL} L ${w * 1.02} ${deskR} L ${w * 1.02} ${deskR + h * 0.006} L ${-w * 0.02} ${deskL + h * 0.006} Z" fill="${mix(warm, "#ffffff", 0.55)}" opacity="0.4"/>
    <path d="M ${w * 0.3} ${deskL} L ${w * 1.02} ${deskR} L ${w * 1.02} ${deskR + h * 0.16} L ${w * 0.28} ${deskL + h * 0.18} Z" fill="${warm}" opacity="0.06" filter="url(#px_bloom${id})"/>
  </g>
  <path d="M ${winX} ${-h * 0.05} L ${w * 1.04} ${-h * 0.05} L ${w * 0.72} ${h * 1.02} L ${w * 0.06} ${h * 1.02} Z" fill="url(#px_shaft${id})" filter="url(#px_bloom${id})"/>`;

  /* ---------------------- PLANO 4: sujeito + laptop ---------------------- */
  const laptop = laptopThreeQuarter(w, h, w * 0.735, deskR + h * 0.06, w * 0.275, id, p, warm);
  const subject = withSubject
    ? humanProfile(w, h, headX, headY, headR, deskL, id, warm, ad, RIM)
    : ambientHero(w, h, deskL, 0.42, id, ad, warm);

  /* ------------------------- PLANO 5: foreground ------------------------- */
  const leaves = Array.from({ length: 3 }, (_, i) => {
    const lx = i === 0 ? -w * 0.06 : w * (1.04 - (i - 1) * 0.06);
    const ly = h * (0.1 + r() * 0.45);
    const ls = w * (0.14 + r() * 0.12);
    const dir = i === 0 ? 1 : -1;
    return `<path d="M ${lx} ${ly} q ${dir * ls * 0.9} ${-ls * 0.5} ${dir * ls * 1.7} ${ls * 0.1} q ${-dir * ls * 0.85} ${ls * 0.75} ${-dir * ls * 1.7} ${-ls * 0.1} z" fill="#060b09" opacity="0.6"/>`;
  }).join("");

  const foreground = `
  <g filter="url(#px_fore${id})">${leaves}</g>
  <rect width="${w}" height="${h}" fill="url(#px_key${id})" opacity="${Math.min(1, (0.85 * RIM)).toFixed(2)}"/>
  <rect width="${w}" height="${h}" fill="url(#px_grade${id})"/>
  <rect width="${w}" height="${h}" fill="${mix(warm, "#7a3b12", 0.55)}" opacity="0.12" style="mix-blend-mode:overlay"/>
  <rect width="${w}" height="${h}" fill="url(#px_vig${id})"/>
  <g opacity="${(0.05 * CHROMA).toFixed(3)}" filter="url(#px_near${id})">
    <rect x="-${(w * 0.0022 * CHROMA).toFixed(2)}" width="${w}" height="${h}" fill="#ff3b30" style="mix-blend-mode:screen"/>
    <rect x="${(w * 0.0022 * CHROMA).toFixed(2)}" width="${w}" height="${h}" fill="#0a84ff" style="mix-blend-mode:screen"/>
  </g>
  <rect width="${w}" height="${h}" filter="url(#px_grain${id})" opacity="${GRAIN.toFixed(3)}"/>`;

  return { defs, body: `${far}${mid}${desk}${laptop}${subject}${foreground}` };
}

/* ---------------------------- planta ambiente ---------------------------- */

function plantCluster(w: number, h: number, cx: number, base: number, s: number, id: string, r: () => number): string {
  const blades = Array.from({ length: 13 }, (_, i) => {
    const a = -1.35 + (i / 12) * 2.5 + (r() - 0.5) * 0.2;
    const len = s * (1.15 + r() * 0.85);
    const tipX = cx + Math.sin(a) * len;
    const tipY = base - Math.cos(a) * len * 0.95;
    const cw = s * (0.07 + r() * 0.05);
    return `<path d="M ${cx.toFixed(1)} ${base.toFixed(1)} Q ${(cx + Math.sin(a) * len * 0.4 - cw).toFixed(1)} ${((base + tipY) / 2).toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)} Q ${(cx + Math.sin(a) * len * 0.45 + cw).toFixed(1)} ${((base + tipY) / 2).toFixed(1)} ${cx.toFixed(1)} ${base.toFixed(1)} Z" fill="#152a1b" opacity="${(0.55 + r() * 0.35).toFixed(2)}"/>`;
  }).join("");
  return `<g filter="url(#px_mid${id})">${blades}<ellipse cx="${cx}" cy="${base}" rx="${s * 0.4}" ry="${s * 0.12}" fill="#0b110d" opacity="0.8"/></g>`;
}

/* --------------------------- laptop em 3/4 ------------------------------- */

function laptopThreeQuarter(
  w: number, h: number, cx: number, base: number, size: number,
  id: string, p: ArtDirection["palette"], warm: string,
): string {
  const bw = size;          // largura da base
  const bh = size * 0.62;   // altura da tela
  const lx = cx - bw * 0.5;
  const rx = cx + bw * 0.5;

  /* quad da base em perspectiva: A back-left, B back-right, C front-right, D front-left */
  const A: [number, number] = [lx - bw * 0.06, base];
  const B: [number, number] = [rx, base - bh * 0.09];
  const C: [number, number] = [rx - bw * 0.1, base + bh * 0.07];
  const D: [number, number] = [lx - bw * 0.14, base + bh * 0.16];
  const pt = (u: number, v: number): [number, number] => {
    const top: [number, number] = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u];
    const bot: [number, number] = [D[0] + (C[0] - D[0]) * u, D[1] + (C[1] - D[1]) * u];
    return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
  };
  const quad = (u0: number, v0: number, u1: number, v1: number) => {
    const q = [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)];
    return `M ${q.map((c) => `${c[0].toFixed(1)} ${c[1].toFixed(1)}`).join(" L ")} Z`;
  };

  /* teclado: 5 fileiras reais com teclas individuais e cap highlight */
  const rows = 5;
  const cols = 13;
  const kU0 = 0.075, kU1 = 0.9, kV0 = 0.1, kV1 = 0.56;
  let keys = "";
  for (let rIdx = 0; rIdx < rows; rIdx++) {
    const v0 = kV0 + ((kV1 - kV0) / rows) * rIdx + 0.006;
    const v1 = kV0 + ((kV1 - kV0) / rows) * (rIdx + 1) - 0.006;
    const isSpace = rIdx === rows - 1;
    const n = isSpace ? 5 : cols;
    for (let c = 0; c < n; c++) {
      const u0 = kU0 + ((kU1 - kU0) / n) * c + 0.006;
      const u1 = kU0 + ((kU1 - kU0) / n) * (c + 1) - 0.006;
      const lit = (0.1 + 0.16 * (u0 - kU0) / (kU1 - kU0)).toFixed(2);
      keys += `<path d="${quad(u0, v0, u1, v1)}" fill="#0c0f14" opacity="0.92"/>`;
      keys += `<path d="${quad(u0, v0, u1, v0 + (v1 - v0) * 0.32)}" fill="${mix(warm, "#ffffff", 0.7)}" opacity="${lit}"/>`;
    }
  }

  /* teclas do laptop com brilho do ambiente + trackpad */
  const trackpad = `
    <path d="${quad(0.32, 0.66, 0.64, 0.93)}" fill="#151a21" opacity="0.9"/>
    <path d="${quad(0.32, 0.66, 0.64, 0.71)}" fill="${mix(warm, "#ffffff", 0.75)}" opacity="0.18"/>`;

  return `
  <g filter="url(#px_near${id})">
    <ellipse cx="${cx}" cy="${base + bh * 0.16}" rx="${bw * 0.7}" ry="${bh * 0.1}" fill="#000000" opacity="0.55" filter="url(#px_bloom${id})"/>

    <!-- corpo/base com espessura de alumínio -->
    <path d="M ${A[0]} ${A[1] + bh * 0.055} L ${B[0]} ${B[1] + bh * 0.055} L ${C[0]} ${C[1] + bh * 0.055} L ${D[0]} ${D[1] + bh * 0.055} Z" fill="#0a0d12"/>
    <path d="M ${D[0]} ${D[1]} L ${C[0]} ${C[1]} L ${C[0]} ${C[1] + bh * 0.05} L ${D[0]} ${D[1] + bh * 0.05} Z" fill="url(#px_metal${id})" opacity="0.85"/>
    <path d="${quad(0, 0, 1, 1)}" fill="url(#px_metal${id})"/>
    <path d="${quad(0.03, 0.05, 0.97, 0.98)}" fill="#161b22" opacity="0.9"/>
    ${keys}
    ${trackpad}
    <path d="M ${D[0]} ${D[1]} L ${C[0]} ${C[1]}" stroke="${mix(warm, "#ffffff", 0.6)}" stroke-width="${bw * 0.006}" opacity="0.5"/>

    <!-- tampa/tela em 3/4 -->
    <path d="M ${lx - bw * 0.04} ${base - bh * 0.02} L ${lx + bw * 0.16} ${base - bh * 0.98} L ${rx + bw * 0.06} ${base - bh * 1.06} L ${rx} ${base - bh * 0.1} Z" fill="#0d1116"/>
    <path d="M ${lx - bw * 0.02} ${base - bh * 0.045} L ${lx + bw * 0.175} ${base - bh * 0.955} L ${rx + bw * 0.04} ${base - bh * 1.03} L ${rx - bw * 0.015} ${base - bh * 0.12} Z" fill="#1a1f27"/>
    <path d="M ${lx + bw * 0.01} ${base - bh * 0.08} L ${lx + bw * 0.19} ${base - bh * 0.92} L ${rx + bw * 0.02} ${base - bh * 0.99} L ${rx - bw * 0.04} ${base - bh * 0.15} Z" fill="url(#px_screen${id})"/>
    <!-- conteúdo da tela -->
    <path d="M ${lx + bw * 0.09} ${base - bh * 0.56} L ${rx - bw * 0.06} ${base - bh * 0.64} L ${rx - bw * 0.06} ${base - bh * 0.46} L ${lx + bw * 0.09} ${base - bh * 0.38} Z" fill="${mix("#2c3440", p.accent, 0.18)}" opacity="0.32"/>
    <path d="M ${lx + bw * 0.13} ${base - bh * 0.34} L ${rx - bw * 0.16} ${base - bh * 0.41} L ${rx - bw * 0.16} ${base - bh * 0.35} L ${lx + bw * 0.13} ${base - bh * 0.28} Z" fill="#39414d" opacity="0.28"/>
    <!-- reflexo diagonal no vidro -->
    <path d="M ${lx + bw * 0.03} ${base - bh * 0.22} L ${lx + bw * 0.26} ${base - bh * 0.95} L ${lx + bw * 0.46} ${base - bh * 0.97} L ${lx + bw * 0.13} ${base - bh * 0.18} Z" fill="#ffffff" opacity="0.07"/>
    <!-- dobradiça -->
    <path d="M ${lx - bw * 0.03} ${base - bh * 0.015} L ${rx - bw * 0.005} ${base - bh * 0.1} L ${rx - bw * 0.02} ${base - bh * 0.06} L ${lx - bw * 0.045} ${base + bh * 0.025} Z" fill="#05070a" opacity="0.9"/>
    <ellipse cx="${cx}" cy="${base - bh * 0.55}" rx="${bw * 0.85}" ry="${bh * 0.8}" fill="url(#px_glow${id})" filter="url(#px_bloom${id})"/>
    <path d="M ${lx - bw * 0.04} ${base - bh * 0.02} L ${lx + bw * 0.16} ${base - bh * 0.98}" stroke="${mix(warm, "#ffffff", 0.5)}" stroke-width="${bw * 0.008}" opacity="0.55"/>
    <path d="M ${rx + bw * 0.06} ${base - bh * 1.06} L ${rx} ${base - bh * 0.1}" stroke="${mix(warm, "#ffffff", 0.4)}" stroke-width="${bw * 0.006}" opacity="0.35"/>
  </g>`;
}


/* --------------- sujeito humano em perfil (contraluz real) --------------- */

function humanProfile(
  w: number, h: number, hx: number, hy: number, R: number, deskL: number,
  id: string, warm: string, ad: ArtDirection,
): string {
  const rim = mix(warm, "#ffffff", 0.45);
  const tilt = 13; // cabeça inclinada olhando para a tela

  // silhueta do rosto em perfil, voltada para a direita
  const face = `M ${hx - R * 0.94} ${hy + R * 0.18}
    C ${hx - R * 1.02} ${hy - R * 0.86}, ${hx - R * 0.2} ${hy - R * 1.24}, ${hx + R * 0.52} ${hy - R * 0.92}
    C ${hx + R * 0.86} ${hy - R * 0.74}, ${hx + R * 0.9} ${hy - R * 0.3}, ${hx + R * 0.87} ${hy - R * 0.12}
    C ${hx + R * 1.03} ${hy + R * 0.02}, ${hx + R * 1.06} ${hy + R * 0.1}, ${hx + R * 0.82} ${hy + R * 0.16}
    C ${hx + R * 0.88} ${hy + R * 0.26}, ${hx + R * 0.78} ${hy + R * 0.28}, ${hx + R * 0.84} ${hy + R * 0.36}
    C ${hx + R * 0.8} ${hy + R * 0.58}, ${hx + R * 0.5} ${hy + R * 0.78}, ${hx + R * 0.16} ${hy + R * 0.82}
    C ${hx - R * 0.34} ${hy + R * 0.86}, ${hx - R * 0.88} ${hy + R * 0.72}, ${hx - R * 0.94} ${hy + R * 0.18} Z`;

  // cabelo curto cobrindo topo e nuca, com franja curta
  const hairShape = `M ${hx - R * 1.06} ${hy + R * 0.34}
    C ${hx - R * 1.2} ${hy - R * 0.72}, ${hx - R * 0.6} ${hy - R * 1.46}, ${hx + R * 0.26} ${hy - R * 1.3}
    C ${hx + R * 0.88} ${hy - R * 1.18}, ${hx + R * 1.02} ${hy - R * 0.6}, ${hx + R * 0.84} ${hy - R * 0.24}
    C ${hx + R * 0.82} ${hy - R * 0.62}, ${hx + R * 0.5} ${hy - R * 0.78}, ${hx + R * 0.16} ${hy - R * 0.72}
    C ${hx - R * 0.34} ${hy - R * 0.64}, ${hx - R * 0.74} ${hy - R * 0.2}, ${hx - R * 0.76} ${hy + R * 0.46} Z`;

  const shoulderY = hy + R * 1.85;
  const handX = hx + R * 3.15;
  const handY = deskL - R * 0.28;

  const torso = `M ${-w * 0.04} ${h * 1.05}
    C ${hx - R * 2.6} ${shoulderY + R * 2.4}, ${hx - R * 1.75} ${shoulderY + R * 0.6}, ${hx - R * 0.85} ${shoulderY - R * 0.35}
    C ${hx - R * 0.15} ${shoulderY - R * 0.8}, ${hx + R * 0.75} ${shoulderY - R * 0.3}, ${hx + R * 1.35} ${shoulderY + R * 0.85}
    C ${hx + R * 1.85} ${shoulderY + R * 2.0}, ${hx + R * 1.95} ${h * 1.05}, ${hx + R * 1.95} ${h * 1.05} Z`;

  // braço: ombro -> cotovelo -> mão no teclado
  const arm = `M ${hx + R * 0.95} ${shoulderY + R * 0.5}
    C ${hx + R * 1.75} ${shoulderY + R * 0.85}, ${hx + R * 2.5} ${handY - R * 0.75}, ${handX} ${handY - R * 0.18}
    L ${handX} ${handY + R * 0.34}
    C ${hx + R * 2.35} ${handY + R * 0.05}, ${hx + R * 1.6} ${shoulderY + R * 1.75}, ${hx + R * 0.72} ${shoulderY + R * 1.6} Z`;

  return `
  <g filter="url(#px_near${id})">
    <path d="${torso}" fill="url(#px_shirt${id})"/>
    <path d="${arm}" fill="url(#px_shirt${id})"/>
    <g opacity="0.35" filter="url(#px_soft${id})">${Array.from({ length: 6 }, (_, i) => {
      const t = i / 5;
      const y0 = shoulderY + R * (0.6 + t * 1.9);
      return `<path d="M ${(hx - R * (0.9 - t * 0.2)).toFixed(1)} ${y0.toFixed(1)} C ${(hx - R * 0.1).toFixed(1)} ${(y0 + R * 0.28).toFixed(1)}, ${(hx + R * 0.7).toFixed(1)} ${(y0 + R * 0.1).toFixed(1)}, ${(hx + R * (1.2 + t * 0.3)).toFixed(1)} ${(y0 + R * 0.5).toFixed(1)}" stroke="#000000" stroke-width="${(R * 0.07).toFixed(2)}" fill="none" opacity="${(0.25 + t * 0.2).toFixed(2)}"/>`;
    }).join("")}</g>
    <path d="M ${hx + R * 1.05} ${shoulderY + R * 0.6} C ${hx + R * 1.9} ${shoulderY + R * 1.0}, ${hx + R * 2.5} ${handY - R * 0.5}, ${handX - R * 0.2} ${handY - R * 0.1}" stroke="${rim}" stroke-width="${R * 0.05}" fill="none" opacity="0.28" filter="url(#px_soft${id})"/>
    <path d="M ${handX - R * 0.1} ${handY - R * 0.2} q ${R * 0.62} ${-R * 0.06} ${R * 0.72} ${R * 0.26} q ${-R * 0.04} ${R * 0.3} ${-R * 0.5} ${R * 0.3} q ${-R * 0.34} ${-R * 0.02} ${-R * 0.32} ${-R * 0.24} z" fill="url(#px_skin${id})" opacity="0.95"/>
    <g opacity="0.5">${Array.from({ length: 4 }, (_, i) => `<path d="M ${(handX + R * (0.08 + i * 0.14)).toFixed(1)} ${(handY - R * 0.16).toFixed(1)} q ${(R * 0.05).toFixed(1)} ${(R * 0.3).toFixed(1)} ${(-R * 0.02).toFixed(1)} ${(R * 0.4).toFixed(1)}" stroke="#050708" stroke-width="${(R * 0.03).toFixed(2)}" fill="none"/>`).join("")}</g>
    <g transform="rotate(${tilt} ${hx} ${hy + R * 1.1})">
      <path d="M ${hx - R * 0.6} ${hy + R * 0.66} L ${hx + R * 0.32} ${hy + R * 0.74} L ${hx + R * 0.26} ${shoulderY - R * 0.35} L ${hx - R * 0.64} ${shoulderY - R * 0.4} Z" fill="url(#px_skin${id})" opacity="0.6"/>
      <path d="${face}" fill="url(#px_skin${id})"/>
      <path d="${face}" fill="#05070a" opacity="0.42"/>
      <!-- modelagem facial: têmpora, maçã do rosto, mandíbula -->
      <path d="M ${hx + R * 0.1} ${hy - R * 0.62} C ${hx + R * 0.62} ${hy - R * 0.5}, ${hx + R * 0.7} ${hy - R * 0.05}, ${hx + R * 0.5} ${hy + R * 0.3} C ${hx + R * 0.2} ${hy + R * 0.5}, ${hx - R * 0.2} ${hy + R * 0.3}, ${hx - R * 0.1} ${hy - R * 0.2} Z" fill="#000000" opacity="0.16" filter="url(#px_soft${id})"/>
      <path d="M ${hx + R * 0.18} ${hy + R * 0.5} C ${hx + R * 0.5} ${hy + R * 0.62}, ${hx + R * 0.7} ${hy + R * 0.5}, ${hx + R * 0.8} ${hy + R * 0.34}" stroke="#050709" stroke-width="${R * 0.09}" fill="none" opacity="0.4" filter="url(#px_soft${id})"/>
      <!-- luz fria da tela no rosto (fill light) -->
      <path d="M ${hx + R * 0.28} ${hy + R * 0.05} C ${hx + R * 0.72} ${hy + R * 0.05}, ${hx + R * 0.86} ${hy + R * 0.3}, ${hx + R * 0.72} ${hy + R * 0.55} C ${hx + R * 0.5} ${hy + R * 0.7}, ${hx + R * 0.28} ${hy + R * 0.6}, ${hx + R * 0.28} ${hy + R * 0.05} Z" fill="#cfe4ff" opacity="0.1" filter="url(#px_soft${id})"/>
      <!-- orelha -->
      <path d="M ${hx - R * 0.36} ${hy - R * 0.06} C ${hx - R * 0.14} ${hy - R * 0.24}, ${hx - R * 0.06} ${hy + R * 0.06}, ${hx - R * 0.14} ${hy + R * 0.28} C ${hx - R * 0.2} ${hy + R * 0.42}, ${hx - R * 0.4} ${hy + R * 0.38}, ${hx - R * 0.36} ${hy - R * 0.06} Z" fill="url(#px_skin${id})" opacity="0.85"/>
      <path d="M ${hx - R * 0.3} ${hy + R * 0.02} C ${hx - R * 0.16} ${hy + R * 0.02}, ${hx - R * 0.16} ${hy + R * 0.22}, ${hx - R * 0.22} ${hy + R * 0.3}" stroke="#0a0605" stroke-width="${R * 0.045}" fill="none" opacity="0.55"/>
      <!-- sobrancelha, órbita e olho -->
      <path d="M ${hx + R * 0.4} ${hy - R * 0.3} q ${R * 0.2} ${-R * 0.02} ${R * 0.32} ${R * 0.06}" stroke="#0a0503" stroke-width="${R * 0.085}" stroke-linecap="round" fill="none" opacity="0.75"/>
      <path d="M ${hx + R * 0.44} ${hy - R * 0.16} q ${R * 0.2} ${R * 0.02} ${R * 0.3} ${R * 0.08}" stroke="#120a06" stroke-width="${R * 0.1}" fill="none" opacity="0.35" filter="url(#px_soft${id})"/>
      <path d="M ${hx + R * 0.5} ${hy - R * 0.03} q ${R * 0.14} ${-R * 0.06} ${R * 0.22} ${R * 0.02} q ${-R * 0.08} ${R * 0.1} ${-R * 0.22} ${-R * 0.02} z" fill="#0b0603" opacity="0.75"/>
      <path d="M ${hx + R * 0.49} ${hy - R * 0.035} q ${R * 0.15} ${-R * 0.07} ${R * 0.24} ${R * 0.02}" stroke="#040202" stroke-width="${R * 0.045}" stroke-linecap="round" fill="none" opacity="0.85"/>
      <!-- nariz: dorso, ponta, narina e sombra -->
      <path d="M ${hx + R * 0.62} ${hy - R * 0.1} C ${hx + R * 0.82} ${hy + R * 0.02}, ${hx + R * 0.86} ${hy + R * 0.1}, ${hx + R * 0.78} ${hy + R * 0.16} C ${hx + R * 0.7} ${hy + R * 0.2}, ${hx + R * 0.64} ${hy + R * 0.14}, ${hx + R * 0.62} ${hy + R * 0.05} Z" fill="#0d0806" opacity="0.35"/>
      <path d="M ${hx + R * 0.68} ${hy + R * 0.16} q ${R * 0.07} ${R * 0.03} ${R * 0.11} ${-R * 0.01}" stroke="#050302" stroke-width="${R * 0.04}" fill="none" opacity="0.7"/>
      <path d="M ${hx + R * 0.52} ${hy + R * 0.2} q ${R * 0.16} ${R * 0.06} ${R * 0.26} ${R * 0.01}" stroke="#000000" stroke-width="${R * 0.05}" fill="none" opacity="0.28" filter="url(#px_soft${id})"/>
      <!-- lábios e queixo -->
      <path d="M ${hx + R * 0.52} ${hy + R * 0.33} q ${R * 0.16} ${-R * 0.05} ${R * 0.26} ${R * 0.0}" stroke="#1c0d08" stroke-width="${R * 0.055}" stroke-linecap="round" fill="none" opacity="0.6"/>
      <path d="M ${hx + R * 0.54} ${hy + R * 0.42} q ${R * 0.14} ${R * 0.04} ${R * 0.22} ${-R * 0.03}" stroke="#0a0503" stroke-width="${R * 0.05}" fill="none" opacity="0.4" filter="url(#px_soft${id})"/>
      <path d="M ${hx + R * 0.4} ${hy + R * 0.56} q ${R * 0.2} ${R * 0.08} ${R * 0.34} ${-R * 0.06}" stroke="#000000" stroke-width="${R * 0.07}" fill="none" opacity="0.3" filter="url(#px_soft${id})"/>
      <!-- barba curta / textura de pele -->
      <g opacity="0.22">${Array.from({ length: 26 }, (_, i) => {
        const a = (i / 26) * Math.PI;
        const jitter = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
        const px = hx + R * (0.18 + 0.5 * Math.cos(a) * jitter);
        const py = hy + R * (0.42 + 0.22 * Math.sin(a * 1.7));
        return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(R * 0.014).toFixed(2)}" fill="#050403"/>`;
      }).join("")}</g>
      <!-- sombra do pescoço -->
      <path d="M ${hx - R * 0.5} ${hy + R * 0.72} C ${hx - R * 0.1} ${hy + R * 0.98}, ${hx + R * 0.2} ${hy + R * 0.95}, ${hx + R * 0.34} ${hy + R * 0.78} L ${hx + R * 0.3} ${hy + R * 1.2} L ${hx - R * 0.56} ${hy + R * 1.15} Z" fill="#000000" opacity="0.45" filter="url(#px_soft${id})"/>
      <path d="${hairShape}" fill="url(#px_hair${id})"/>
      <!-- mechas de cabelo -->
      <g opacity="0.5">${Array.from({ length: 16 }, (_, i) => {
        const t = i / 15;
        const sx = hx - R * (0.95 - t * 1.5);
        const sy = hy - R * (0.5 + Math.sin(t * Math.PI) * 0.62);
        return `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} q ${(R * 0.22).toFixed(1)} ${(-R * (0.3 + t * 0.22)).toFixed(1)} ${(R * (0.42 + t * 0.16)).toFixed(1)} ${(-R * 0.36).toFixed(1)}" stroke="${mix(warm, "#2a1a10", 0.55)}" stroke-width="${(R * 0.018).toFixed(2)}" fill="none" opacity="${(0.25 + (i % 3) * 0.2).toFixed(2)}"/>`;
      }).join("")}</g>

      <path d="M ${hx + R * 0.3} ${hy - R * 1.12} C ${hx + R * 0.82} ${hy - R * 1.0}, ${hx + R * 0.98} ${hy - R * 0.62}, ${hx + R * 0.86} ${hy - R * 0.34}" stroke="${rim}" stroke-width="${R * 0.05}" fill="none" opacity="0.75" filter="url(#px_soft${id})"/>
      <path d="M ${hx + R * 0.86} ${hy - R * 0.18} C ${hx + R * 1.03} ${hy + R * 0.0}, ${hx + R * 1.0} ${hy + R * 0.14}, ${hx + R * 0.8} ${hy + R * 0.2}" stroke="${rim}" stroke-width="${R * 0.055}" fill="none" opacity="0.7" filter="url(#px_soft${id})"/>
      <path d="M ${hx + R * 0.8} ${hy + R * 0.42} C ${hx + R * 0.74} ${hy + R * 0.62}, ${hx + R * 0.48} ${hy + R * 0.78}, ${hx + R * 0.2} ${hy + R * 0.8}" stroke="${rim}" stroke-width="${R * 0.05}" fill="none" opacity="0.5" filter="url(#px_soft${id})"/>
      <path d="M ${hx - R * 0.5} ${hy - R * 1.16} C ${hx + R * 0.1} ${hy - R * 1.3}, ${hx + R * 0.6} ${hy - R * 1.12}, ${hx + R * 0.8} ${hy - R * 0.8}" stroke="${rim}" stroke-width="${R * 0.035}" fill="none" opacity="0.35" filter="url(#px_soft${id})"/>
      <g opacity="0.3" filter="url(#px_soft${id})">${Array.from({ length: 7 }, (_, i) => `<path d="M ${hx - R * (0.9 - i * 0.24)} ${hy - R * (0.4 + i * 0.08)} q ${R * 0.3} ${-R * (0.55 + i * 0.05)} ${R * (0.7 + i * 0.05)} ${-R * 0.62}" stroke="${mix(warm, "#ffffff", 0.2)}" stroke-width="${R * 0.02}" fill="none"/>`).join("")}</g>
    </g>
    <path d="M ${hx + R * 1.0} ${shoulderY + R * 0.05} C ${hx + R * 1.55} ${shoulderY + R * 0.55}, ${hx + R * 1.85} ${shoulderY + R * 1.5}, ${hx + R * 1.95} ${shoulderY + R * 2.4}" stroke="${rim}" stroke-width="${R * 0.075}" fill="none" opacity="0.35" filter="url(#px_soft${id})"/>
    <path d="M ${hx - R * 0.9} ${shoulderY - R * 0.25} C ${hx - R * 0.2} ${shoulderY - R * 0.7}, ${hx + R * 0.7} ${shoulderY - R * 0.25}, ${hx + R * 1.3} ${shoulderY + R * 0.8}" stroke="${rim}" stroke-width="${R * 0.05}" fill="none" opacity="0.22" filter="url(#px_soft${id})"/>
  </g>`;
}


/* ------------------ cena sem pessoa (produto / abstrato) ----------------- */

function ambientHero(
  w: number, h: number, deskL: number, camX: number,
  id: string, ad: ArtDirection, warm: string,
): string {
  const cx = w * camX;
  const u = w * 0.001;
  return `
  <g filter="url(#px_near${id})">
    <ellipse cx="${cx}" cy="${deskL + h * 0.03}" rx="${u * 280}" ry="${u * 40}" fill="#000000" opacity="0.42" filter="url(#px_bloom${id})"/>
    <rect x="${cx - u * 140}" y="${deskL - u * 300}" width="${u * 280}" height="${u * 310}" rx="${u * 26}" fill="url(#px_shirt${id})"/>
    <rect x="${cx - u * 140}" y="${deskL - u * 300}" width="${u * 40}" height="${u * 310}" rx="${u * 20}" fill="${warm}" opacity="0.18"/>
    <ellipse cx="${cx}" cy="${deskL - u * 150}" rx="${u * 320}" ry="${u * 240}" fill="url(#px_glow${id})" filter="url(#px_bloom${id})"/>
  </g>`;
}
