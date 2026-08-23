/**
 * NEXORA NATIVE COMPOSITOR — v2 (art-directed)
 * ---------------------------------------------------------------------------
 * Composição vetorial 100% nativa, agora dirigida pela ArtDirection derivada
 * da descrição do cliente (nicho, plataforma, público, oferta, CTA, estilo)
 * e das referências de qualidade treinadas.
 *
 * - 4 templates de layout (editorial, spotlight, split, bold-stack)
 * - motivos vetoriais por intenção (pessoa+notebook, gráfico, app, produto…)
 * - suporta fundo fotográfico real (modo híbrido) via data URI
 *
 * Zero IA externa. Tudo em memória, em milissegundos.
 */

import type { RenderSpec } from "./render-pipeline.server";
import type { ArtDirection, Motif } from "./creative-art-direction.server";

const enc = new TextEncoder();

export function svgToBytes(svg: string): Uint8Array {
  return enc.encode(svg);
}

function dims(spec: RenderSpec): { w: number; h: number } {
  const [w, h] = spec.resolution.split("x").map((n) => Number(n) || 1080);
  return { w: w!, h: h! };
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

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

/* ============================ MOTIVOS VETORIAIS ============================ */

function motifArt(motif: Motif, w: number, h: number, ad: ArtDirection, cx: number, cy: number, scale: number): string {
  const a = ad.palette.accent;
  const s = (n: number) => n * scale * (w / 1080);
  const g = (body: string) => `<g transform="translate(${cx},${cy})" opacity="0.95">${body}</g>`;

  switch (motif) {
    case "person-laptop":
      return g(`
        <ellipse cx="0" cy="${s(210)}" rx="${s(300)}" ry="${s(34)}" fill="${a}" opacity="0.18"/>
        <rect x="${-s(210)}" y="${s(70)}" width="${s(420)}" height="${s(24)}" rx="${s(12)}" fill="${a}"/>
        <path d="M ${-s(170)} ${s(70)} L ${-s(130)} ${-s(60)} L ${s(130)} ${-s(60)} L ${s(170)} ${s(70)} Z" fill="#ffffff" opacity="0.9"/>
        <path d="M ${-s(150)} ${s(56)} L ${-s(116)} ${-s(46)} L ${s(116)} ${-s(46)} L ${s(150)} ${s(56)} Z" fill="${ad.palette.bg1}"/>
        <circle cx="0" cy="${-s(200)}" r="${s(66)}" fill="#ffffff" opacity="0.92"/>
        <path d="M ${-s(120)} ${-s(64)} q ${s(120)} ${-s(120)} ${s(240)} 0 z" fill="#ffffff" opacity="0.78"/>
        <path d="M ${-s(96)} ${s(20)} l ${s(60)} ${-s(50)} l ${s(52)} ${s(30)} l ${s(74)} ${-s(74)}" stroke="${a}" stroke-width="${s(9)}" fill="none" stroke-linecap="round"/>
      `);
    case "growth-chart":
      return g(`
        <rect x="${-s(240)}" y="${-s(180)}" width="${s(480)}" height="${s(360)}" rx="${s(28)}" fill="#ffffff" opacity="0.08"/>
        ${[0, 1, 2, 3].map((i) => `<rect x="${-s(190) + i * s(100)}" y="${s(150) - s(70 + i * 60)}" width="${s(62)}" height="${s(70 + i * 60)}" rx="${s(12)}" fill="${a}" opacity="${0.45 + i * 0.18}"/>`).join("")}
        <path d="M ${-s(180)} ${s(60)} L ${-s(60)} ${-s(10)} L ${s(60)} ${-s(70)} L ${s(190)} ${-s(150)}" stroke="#ffffff" stroke-width="${s(10)}" fill="none" stroke-linecap="round"/>
        <circle cx="${s(190)}" cy="${-s(150)}" r="${s(20)}" fill="#ffffff"/>
      `);
    case "mobile-app":
      return g(`
        <rect x="${-s(140)}" y="${-s(250)}" width="${s(280)}" height="${s(500)}" rx="${s(46)}" fill="#ffffff" opacity="0.92"/>
        <rect x="${-s(118)}" y="${-s(220)}" width="${s(236)}" height="${s(440)}" rx="${s(30)}" fill="${ad.palette.bg1}"/>
        <rect x="${-s(90)}" y="${-s(180)}" width="${s(180)}" height="${s(96)}" rx="${s(16)}" fill="${a}" opacity="0.85"/>
        ${[0, 1, 2].map((i) => `<rect x="${-s(90)}" y="${-s(50) + i * s(64)}" width="${s(180)}" height="${s(40)}" rx="${s(12)}" fill="#ffffff" opacity="${0.35 - i * 0.08}"/>`).join("")}
        <circle cx="0" cy="${s(178)}" r="${s(22)}" fill="${a}"/>
      `);
    case "product-box":
      return g(`
        <path d="M 0 ${-s(210)} L ${s(230)} ${-s(90)} L ${s(230)} ${s(150)} L 0 ${s(270)} L ${-s(230)} ${s(150)} L ${-s(230)} ${-s(90)} Z" fill="#ffffff" opacity="0.9"/>
        <path d="M 0 ${-s(210)} L ${s(230)} ${-s(90)} L 0 ${s(30)} L ${-s(230)} ${-s(90)} Z" fill="${a}"/>
        <path d="M 0 ${s(30)} L ${s(230)} ${-s(90)} L ${s(230)} ${s(150)} L 0 ${s(270)} Z" fill="${ad.palette.bg2}" opacity="0.85"/>
      `);
    case "coach-speech":
      return g(`
        <circle cx="${-s(120)}" cy="${-s(120)}" r="${s(80)}" fill="#ffffff" opacity="0.92"/>
        <path d="M ${-s(240)} ${s(120)} q ${s(120)} ${-s(170)} ${s(240)} 0 z" fill="#ffffff" opacity="0.8"/>
        <rect x="${s(20)}" y="${-s(210)}" width="${s(280)}" height="${s(180)}" rx="${s(26)}" fill="${a}"/>
        <path d="M ${s(70)} ${-s(30)} l 0 ${s(56)} l ${s(60)} ${-s(56)} z" fill="${a}"/>
        ${[0, 1, 2].map((i) => `<rect x="${s(50)}" y="${-s(180) + i * s(46)}" width="${s(220 - i * 60)}" height="${s(20)}" rx="${s(10)}" fill="${ad.palette.bg1}" opacity="0.7"/>`).join("")}
      `);
    default:
      return g(`
        <circle cx="0" cy="0" r="${s(210)}" fill="${a}" opacity="0.22"/>
        <circle cx="0" cy="0" r="${s(140)}" fill="${a}" opacity="0.34"/>
        <circle cx="0" cy="0" r="${s(70)}" fill="#ffffff" opacity="0.9"/>
      `);
  }
}

/* ============================== BACKDROP ============================== */

/**
 * Cena cinematográfica nativa (sem IA): reproduz a linguagem de foto de
 * ambiente — janela ampla com luz lateral, profundidade desfocada, plano de
 * mesa, bokeh, rim light quente, vinheta e grão de filme.
 */
function cinematicScene(w: number, h: number, ad: ArtDirection, id: string): string {
  const p = ad.palette;
  const horizon = h * 0.68;
  const winX = w * 0.34;
  const winW = w * 0.74;
  const bokeh = [
    [0.55, 0.16, 0.052], [0.7, 0.09, 0.032], [0.84, 0.22, 0.044],
    [0.94, 0.12, 0.026], [0.63, 0.3, 0.022], [0.78, 0.37, 0.03],
    [0.47, 0.26, 0.018], [0.88, 0.34, 0.02],
  ];
  // FUNDO LONGE (fora da janela) — muito desfocado
  const far = `
    <rect x="${winX}" y="${-h * 0.06}" width="${winW}" height="${h * 0.82}" fill="url(#day${id})"/>
    ${[0.06, 0.2, 0.33, 0.48, 0.62].map((t, i) => `<rect x="${winX + winW * t}" y="${h * (0.06 + (i % 3) * 0.05)}" width="${winW * 0.1}" height="${h * 0.62}" fill="${p.bg1}" opacity="${0.1 + (i % 3) * 0.05}"/>`).join("")}
    ${bokeh.map(([bx, by, br]) => `<circle cx="${w * bx}" cy="${h * by}" r="${w * br}" fill="#fff7ea" opacity="0.16"/>`).join("")}`;
  // CAIXILHOS DA JANELA — desfoque médio
  const frame = `
    ${[0, 1, 2].map((i) => `<rect x="${winX + w * 0.04 + i * w * 0.24}" y="${-h * 0.06}" width="${w * 0.02}" height="${h * 0.82}" fill="${p.bg1}" opacity="0.75"/>`).join("")}
    <rect x="${winX}" y="${h * 0.28}" width="${winW}" height="${w * 0.02}" fill="${p.bg1}" opacity="0.62"/>
    <rect x="${winX - w * 0.022}" y="${-h * 0.06}" width="${w * 0.022}" height="${h * 0.86}" fill="${p.bg1}" opacity="0.92"/>`;
  // PLANTA + PAREDE ESQUERDA — meio-termo
  const mid = `
    <path d="M ${-w * 0.05} 0 L ${w * 0.3} ${h * 0.04} L ${w * 0.27} ${h} L ${-w * 0.05} ${h} Z" fill="${p.bg1}" opacity="0.96"/>
    <g opacity="0.9">
      ${[-0.16, -0.06, 0.04, 0.13, 0.2].map((a, i) => `<path d="M ${w * 0.33} ${h * 0.62} q ${w * (0.08 + a)} ${-h * (0.14 + i * 0.02)} ${w * (0.13 + a)} ${-h * 0.03} q ${-w * 0.05} ${h * 0.11} ${-w * (0.13 + a)} ${h * 0.03} z" fill="${p.bg1}" opacity="0.8"/>`).join("")}
    </g>`;
  return `
  <g filter="url(#far${id})">
    <rect width="${w}" height="${h}" fill="url(#room${id})"/>
    ${far}
  </g>
  <g filter="url(#depth${id})">${frame}${mid}</g>
  <path d="M ${winX} 0 L ${w} 0 L ${w * 0.5} ${h} L ${w * 0.04} ${h} Z" fill="url(#shaft${id})" filter="url(#soft${id})"/>
  <g>
    <path d="M 0 ${horizon} L ${w} ${horizon * 0.95} L ${w} ${h} L 0 ${h} Z" fill="url(#desk${id})"/>
    <rect x="0" y="${horizon - w * 0.0045}" width="${w}" height="${w * 0.0045}" fill="#fff3e0" opacity="0.32"/>
    <path d="M ${w * 0.35} ${horizon} L ${w} ${horizon * 0.95} L ${w} ${horizon + h * 0.1} L ${w * 0.3} ${horizon + h * 0.12} Z" fill="#fff3e0" opacity="0.06" filter="url(#soft${id})"/>
    <ellipse cx="${w * 0.5}" cy="${horizon + h * 0.055}" rx="${w * 0.38}" ry="${h * 0.04}" fill="#000000" opacity="0.3" filter="url(#soft${id})"/>
  </g>
  <rect width="${w}" height="${h}" fill="url(#rim${id})"/>
  <rect width="${w}" height="${h}" fill="url(#glow${id})"/>
  <rect width="${w}" height="${h}" fill="url(#vig${id})"/>
  <rect width="${w}" height="${h}" filter="url(#grain${id})" opacity="0.11"/>`;
}



function backdrop(w: number, h: number, ad: ArtDirection, id: string, photoDataUri?: string | null): string {
  const p = ad.palette;
  const defs = `
  <defs>
    <linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.bg1}"/>
      <stop offset="100%" stop-color="${p.bg2}"/>
    </linearGradient>
    <linearGradient id="room${id}" x1="0" y1="0" x2="1" y2="0.6">
      <stop offset="0%" stop-color="${p.bg1}"/>
      <stop offset="55%" stop-color="${p.bg2}"/>
      <stop offset="100%" stop-color="${p.bg1}"/>
    </linearGradient>
    <linearGradient id="day${id}" x1="0.1" y1="0" x2="0.35" y2="1">
      <stop offset="0%" stop-color="#fbf6ee" stop-opacity="0.96"/>
      <stop offset="35%" stop-color="#efe4d6" stop-opacity="0.86"/>
      <stop offset="70%" stop-color="#cbbfae" stop-opacity="0.6"/>
      <stop offset="100%" stop-color="${p.bg2}" stop-opacity="0.3"/>
    </linearGradient>
    <linearGradient id="shaft${id}" x1="0.9" y1="0" x2="0.1" y2="1">
      <stop offset="0%" stop-color="#fff4e2" stop-opacity="0.26"/>
      <stop offset="100%" stop-color="#fff4e2" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rim${id}" x1="1" y1="0" x2="0" y2="0.4">
      <stop offset="0%" stop-color="#ffd9a8" stop-opacity="0.18"/>
      <stop offset="45%" stop-color="#ffd9a8" stop-opacity="0"/>
      <stop offset="100%" stop-color="${p.bg1}" stop-opacity="0.35"/>
    </linearGradient>

    <linearGradient id="scrim${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.bg1}" stop-opacity="0"/>
      <stop offset="42%" stop-color="${p.bg1}" stop-opacity="0.18"/>
      <stop offset="72%" stop-color="${p.bg1}" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="${p.bg1}" stop-opacity="0.9"/>
    </linearGradient>
    <linearGradient id="desk${id}" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stop-color="${p.bg2}" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="${p.bg1}" stop-opacity="0.98"/>
    </linearGradient>
    <radialGradient id="glow${id}" cx="72%" cy="24%" r="70%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="${ad.lightingGlow * 0.7}"/>
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vig${id}" cx="50%" cy="42%" r="80%">
      <stop offset="62%" stop-color="${p.bg1}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${p.bg1}" stop-opacity="0.7"/>
    </radialGradient>
    <filter id="far${id}" x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation="${Math.max(4, w * 0.022)}"/>
    </filter>
    <filter id="depth${id}" x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation="${Math.max(2, w * 0.007)}"/>
    </filter>
    <filter id="soft${id}" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="${Math.max(4, w * 0.03)}"/>
    </filter>
    <filter id="grain${id}" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  </defs>`;


  if (photoDataUri) {
    return `${defs}
  <image href="${photoDataUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${w}" height="${h}" fill="url(#scrim${id})"/>
  <rect width="${w}" height="${h}" fill="url(#glow${id})" opacity="0.5"/>`;
  }

  // FUNDO 100% NEXORA: motor fotorreal nativo (zero IA externa)
  const photoreal = buildPhotorealBackdrop(
    w, h, ad, id,
    `${ad.kicker}|${ad.headline}|${ad.subline}|${ad.cta}`,
  );

  return `${defs}${photoreal.defs}
  <rect width="${w}" height="${h}" fill="url(#bg${id})"/>
${photoreal.body}`;
}

function ctaBlock(w: number, h: number, ad: ArtDirection, y: number): string {
  const cta = ad.cta.trim();
  if (!cta) return "";
  const bw = Math.min(w * 0.78, Math.max(w * 0.42, cta.length * w * 0.026));
  const bh = w * 0.105;
  return `
  <g>
    <rect x="${(w - bw) / 2}" y="${y}" rx="${bh / 2}" width="${bw}" height="${bh}" fill="${ad.palette.accent}"/>
    <text x="${w / 2}" y="${y + bh * 0.68}" font-size="${Math.round(w * 0.038)}" font-weight="700" fill="${ad.palette.bg1}" text-anchor="middle">${esc(cta)}</text>
  </g>`;
}

/* ============================== PÔSTER ============================== */

export function composePoster(spec: RenderSpec, ad: ArtDirection, photoDataUri?: string | null): string {
  const { w, h } = dims(spec);
  const t = ad.typography;
  const titleSize = Math.round(w * (ad.template === "bold-stack" ? 0.095 : 0.078));
  const subSize = Math.round(w * 0.034);
  const kickSize = Math.round(w * 0.024);
  const title = wrap(ad.headline, ad.template === "bold-stack" ? 18 : 24, 3);
  const sub = wrap(ad.subline, 46, 2);

  const layout = {
    editorial: { titleY: h * 0.62, motifY: h * 0.32, motifScale: 0.85, ctaY: h * 0.82, align: "middle" },
    spotlight: { titleY: h * 0.72, motifY: h * 0.36, motifScale: 1.0, ctaY: h * 0.85, align: "middle" },
    split: { titleY: h * 0.68, motifY: h * 0.3, motifScale: 0.78, ctaY: h * 0.85, align: "middle" },
    "bold-stack": { titleY: h * 0.34, motifY: h * 0.68, motifScale: 0.8, ctaY: h * 0.86, align: "middle" },
  }[ad.template];

  const motif = photoDataUri ? "" : motifArt(ad.motif, w, h, ad, w / 2, layout.motifY, layout.motifScale);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${t.display}">
${backdrop(w, h, ad, "p", photoDataUri)}
${motif}
  <rect width="${w}" height="${h}" fill="url(#scrimp)"/>
  <rect width="${w}" height="${h}" filter="url(#grainp)" opacity="0.10"/>
  <text x="${w / 2}" y="${layout.titleY - titleSize * 1.5}" font-size="${kickSize}" fill="${ad.palette.accent}" text-anchor="middle" letter-spacing="${kickSize * 0.28}" font-weight="700">${esc(ad.kicker)}</text>
  <g fill="${ad.palette.ink}" text-anchor="middle">
    ${title.map((l, i) => `<text x="${w / 2}" y="${layout.titleY + i * titleSize * 1.12}" font-size="${titleSize}" font-weight="${t.weight}" letter-spacing="${t.tracking}">${esc(l)}</text>`).join("\n    ")}
    ${sub.map((l, i) => `<text x="${w / 2}" y="${layout.titleY + title.length * titleSize * 1.12 + i * subSize * 1.35}" font-size="${subSize}" fill="${ad.palette.muted}" font-family="${t.body}">${esc(l)}</text>`).join("\n    ")}
  </g>
${ctaBlock(w, h, ad, layout.ctaY)}
</svg>`;
}

/* ============================== VÍDEO ============================== */

export function composeMotion(spec: RenderSpec, ad: ArtDirection, photoDataUri?: string | null): string {
  const { w, h } = dims(spec);
  const t = ad.typography;
  const total = Math.max(1, spec.duration);
  let acc = 0;
  const scenes = spec.scenes.map((s) => {
    const begin = acc;
    acc += s.duration;
    return { s, begin, dur: s.duration };
  });

  const titleSize = Math.round(w * 0.066);
  const capSize = Math.round(w * 0.032);

  const layers = scenes
    .map(({ s, begin, dur }, i) => {
      const lines = wrap(s.onScreenText || s.visual, 26, 3);
      const y = h * 0.46;
      const motif = photoDataUri ? "" : motifArt(ad.motif, w, h, ad, w / 2, h * 0.26, 0.62);
      return `
  <g opacity="0">
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.86;1" begin="${begin}s" dur="${dur}s" fill="remove" repeatCount="1"/>
    <animateTransform attributeName="transform" type="translate" additive="sum" values="0,${h * 0.03};0,0" begin="${begin}s" dur="${Math.min(0.8, dur / 2)}s" fill="freeze"/>
    ${i === 0 ? motif : ""}
    ${lines.map((l, k) => `<text x="${w / 2}" y="${y + k * titleSize * 1.15}" font-size="${titleSize}" font-weight="${t.weight}" letter-spacing="${t.tracking}" fill="${ad.palette.ink}" text-anchor="middle">${esc(l)}</text>`).join("\n    ")}
    <text x="${w / 2}" y="${h * 0.62}" font-size="${capSize}" fill="${ad.palette.muted}" font-family="${t.body}" text-anchor="middle">${esc(wrap(s.narration || "", 52, 1)[0] ?? "")}</text>
    <text x="${w / 2}" y="${h * 0.1}" font-size="${Math.round(w * 0.024)}" fill="${ad.palette.accent}" text-anchor="middle" letter-spacing="4">${esc(ad.kicker)} · ${i + 1}/${scenes.length}</text>
  </g>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${t.display}">
${backdrop(w, h, ad, "m", photoDataUri)}
  <circle cx="${w * 0.5}" cy="${h * 0.28}" r="${w * 0.22}" fill="${ad.palette.accent}" opacity="0.12">
    <animate attributeName="r" values="${w * 0.2};${w * 0.26};${w * 0.2}" dur="${Math.max(4, total / 2)}s" repeatCount="indefinite"/>
  </circle>
${layers}
  <g opacity="0">
    <animate attributeName="opacity" values="0;1" begin="${Math.max(0, total - 2.2)}s" dur="0.6s" fill="freeze"/>
    ${ctaBlock(w, h, ad, h * 0.78)}
  </g>
  <rect x="0" y="${h - Math.max(6, h * 0.006)}" width="0" height="${Math.max(6, h * 0.006)}" fill="${ad.palette.accent}">
    <animate attributeName="width" from="0" to="${w}" dur="${total}s" fill="freeze"/>
  </rect>
</svg>`;
}
