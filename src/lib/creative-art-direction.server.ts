/**
 * NEXORA — CREATIVE ART DIRECTION (Caminho 1 + Caminho 3)
 * ---------------------------------------------------------------------------
 * Transforma a descrição do cliente (prompt, nicho, plataforma, público,
 * oferta, CTA e estilo visual) em uma DIREÇÃO DE ARTE concreta:
 * template, layout, paleta, tipografia, motivo vetorial e copy.
 *
 * Reconecta as referências de qualidade (`nexora_creative_quality_standard`)
 * ao caminho ativo do Criador de Criativos: os color/lighting tokens treinados
 * passam a influenciar a paleta e o tratamento de luz da peça nativa.
 *
 * Server-only. Zero IA externa.
 */

import type { RenderSpec } from "./render-pipeline.server";
import { loadQualityStandard } from "./creative-quality-standard.server";

export type Motif =
  | "person-laptop"
  | "growth-chart"
  | "mobile-app"
  | "product-box"
  | "coach-speech"
  | "abstract";

export type Template = "editorial" | "spotlight" | "split" | "bold-stack";

export type ArtDirection = {
  template: Template;
  motif: Motif;
  palette: { bg1: string; bg2: string; accent: string; ink: string; muted: string };
  typography: { display: string; body: string; weight: number; tracking: number };
  headline: string;
  subline: string;
  kicker: string;
  cta: string;
  lightingGlow: number;
  grain: boolean;
  source: "quality_standard" | "deterministic";
  /** Parâmetros físicos derivados das referências de qualidade treinadas. */
  realism: {
    /** multiplicador global do desfoque de profundidade (bokeh/DOF) */
    depth: number;
    /** intensidade do grão de filme (0–0.3) */
    grain: number;
    /** halação / bloom das fontes de luz */
    bloom: number;
    /** contraste do grading cinematográfico */
    contrast: number;
    /** aberração cromática de lente */
    chroma: number;
    /** força da rim light quente no sujeito */
    rimLight: number;
    /** vinheta */
    vignette: number;
    /** hora do dia forçada pelas referências de iluminação */
    hour: "golden" | "daylight" | "dusk" | null;
    /** tokens proibidos pelas referências (não renderizar) */
    forbidden: string[];
    /** ritmo de movimento derivado de motion_tokens (vídeo) */
    motionPace: number;
  };
};

const STYLE_KEYWORDS: Record<string, Partial<ArtDirection["typography"]> & { template?: Template }> = {
  minimal: { display: "Inter, Helvetica, Arial, sans-serif", weight: 600, tracking: -1, template: "editorial" },
  cinematográfico: { display: "Georgia, 'Times New Roman', serif", weight: 700, tracking: -2, template: "spotlight" },
  cinematografico: { display: "Georgia, 'Times New Roman', serif", weight: 700, tracking: -2, template: "spotlight" },
  luxo: { display: "Georgia, 'Times New Roman', serif", weight: 600, tracking: 2, template: "editorial" },
  vibrante: { display: "Inter, Helvetica, Arial, sans-serif", weight: 900, tracking: -3, template: "bold-stack" },
  moderno: { display: "Inter, Helvetica, Arial, sans-serif", weight: 800, tracking: -2, template: "split" },
  tech: { display: "'JetBrains Mono', Menlo, monospace", weight: 700, tracking: -1, template: "split" },
};

const MOTIF_KEYWORDS: Array<{ motif: Motif; words: string[] }> = [
  { motif: "person-laptop", words: ["notebook", "laptop", "computador", "escritório", "escritorio", "trabalhando", "home office", "empreendedor", "empreendedora"] },
  { motif: "growth-chart", words: ["vendas", "faturamento", "lucro", "crescimento", "resultado", "gráfico", "grafico", "investimento", "renda"] },
  { motif: "mobile-app", words: ["app", "aplicativo", "celular", "mobile", "instagram", "whatsapp", "tela"] },
  { motif: "product-box", words: ["produto", "caixa", "kit", "curso", "ebook", "combo", "loja"] },
  { motif: "coach-speech", words: ["mentoria", "aula", "palestra", "consultoria", "professor", "coach", "treinamento"] },
];

function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function detectMotif(text: string): Motif {
  const t = norm(text);
  for (const { motif, words } of MOTIF_KEYWORDS) {
    if (words.some((w) => t.includes(norm(w)))) return motif;
  }
  return "abstract";
}

function paletteFromTokens(tokens: string[], seed: string) {
  const t = norm(tokens.join(" "));
  const h = hash(seed) % 360;
  const warm = /warm|golden|amber|sunset|quente|dourad/.test(t);
  const cool = /cool|blue|teal|azul|frio|noturn/.test(t);
  const mono = /monochrome|preto e branco|mono/.test(t);
  const base = mono ? 220 : warm ? 24 : cool ? 212 : h;
  const sat = mono ? 8 : /vibrant|saturad|vibrante/.test(t) ? 88 : 62;
  return {
    bg1: `hsl(${base} ${Math.round(sat * 0.5)}% 9%)`,
    bg2: `hsl(${(base + 28) % 360} ${Math.round(sat * 0.7)}% 22%)`,
    accent: `hsl(${(base + 168) % 360} ${sat}% 58%)`,
    ink: "#ffffff",
    muted: "rgba(255,255,255,0.78)",
  };
}

function firstSentence(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const cut = clean.split(/[.!?;]/)[0] ?? clean;
  return (cut.length > max ? `${cut.slice(0, max - 1).trim()}…` : cut) || clean.slice(0, max);
}

/** Copy publicitária derivada da oferta/CTA — nunca o prompt cru como headline. */
function buildCopy(spec: RenderSpec): { headline: string; subline: string; kicker: string } {
  const p = spec.photo;
  const scene = spec.scenes[0]?.visual ?? spec.branding.title;
  const offer = (p?.offer ?? "").trim();
  const audience = (p?.audience ?? "").trim();
  const platform = (p?.platform ?? "").trim();

  const headline = offer
    ? firstSentence(offer, 46)
    : firstSentence(spec.branding.title || scene, 46);
  const subline = audience
    ? firstSentence(audience, 70)
    : offer
      ? firstSentence(scene, 70)
      : "";
  const kicker = (platform || p?.style || "NEXORA").toUpperCase().slice(0, 24);
  return { headline, subline, kicker };
}

export async function buildArtDirection(spec: RenderSpec): Promise<ArtDirection> {
  const p = spec.photo;
  const styleText = norm(p?.style ?? "");
  const sceneText = [
    spec.scenes.map((s) => `${s.visual} ${s.onScreenText}`).join(" "),
    p?.offer ?? "",
    p?.audience ?? "",
    spec.branding?.title ?? "",
    (spec.branding as unknown as { subtitle?: string }).subtitle ?? "",
    (spec as unknown as { prompt?: string }).prompt ?? "",
  ].join(" ");


  let rows: Awaited<ReturnType<typeof loadQualityStandard>> = [];
  try {
    rows = await loadQualityStandard();
  } catch {
    rows = [];
  }
  const scoped = rows.filter((r) => r.media_type === (spec.mode === "photo" ? "image" : "video"));
  const pool = scoped.length ? scoped : rows;
  const colorTokens = pool.flatMap((r) => r.color_tokens ?? []);
  const lightTokens = pool.flatMap((r) => r.lighting_tokens ?? []);
  const realismTokens = pool.flatMap((r) => r.realism_tokens ?? []);
  const motionTokens = pool.flatMap((r) => r.motion_tokens ?? []);
  const forbiddenTokens = Array.from(
    new Set(pool.flatMap((r) => r.forbidden_tokens ?? []).map((t) => norm(t))),
  );
  const tierBoost = pool.some((r) => /4k|uhd|8k/.test(norm(r.resolution_tier ?? ""))) ? 1.18 : 1;


  const seed = `${spec.branding.title}|${p?.style ?? ""}|${p?.platform ?? ""}`;
  const palette = paletteFromTokens([...colorTokens, styleText], seed);

  let typography: ArtDirection["typography"] = {
    display: "Inter, Helvetica, Arial, sans-serif",
    body: "Inter, Helvetica, Arial, sans-serif",
    weight: 800,
    tracking: -2,
  };
  let template: Template = (["editorial", "spotlight", "split", "bold-stack"] as Template[])[
    hash(seed) % 4
  ]!;
  for (const [word, cfg] of Object.entries(STYLE_KEYWORDS)) {
    if (styleText.includes(norm(word))) {
      typography = { ...typography, ...cfg };
      if (cfg.template) template = cfg.template;
    }
  }

  const lightText = norm(lightTokens.join(" "));
  const glow = /soft|volumetric|golden|suave|difus/.test(lightText) ? 0.55 : 0.34;
  const realism = deriveRealism(realismTokens, lightTokens, motionTokens, forbiddenTokens, tierBoost);
  const copy = buildCopy(spec);

  return {
    template,
    motif: detectMotif(sceneText),
    palette,
    typography,
    headline: copy.headline,
    subline: copy.subline,
    kicker: copy.kicker,
    cta: spec.branding.cta || "Saiba mais",
    lightingGlow: glow,
    grain: true,
    source: pool.length ? "quality_standard" : "deterministic",
    realism,
  };
}

/** Traduz os tokens treinados das referências em parâmetros físicos de render. */
function deriveRealism(
  realismTokens: string[],
  lightingTokens: string[],
  motionTokens: string[],
  forbidden: string[],
  tierBoost: number,
): ArtDirection["realism"] {
  const rt = norm(realismTokens.join(" "));
  const lt = norm(lightingTokens.join(" "));
  const mt = norm(motionTokens.join(" "));
  const has = (re: RegExp, ...src: string[]) => src.some((s) => re.test(s));

  let depth = 1;
  if (has(/bokeh|shallow|profundidade|depth of field|dof|desfoque/, rt, lt)) depth *= 1.45;
  if (has(/macro|closeup|close-up/, rt)) depth *= 1.25;
  if (has(/deep focus|nitid|sharp|hiper-?realista|hyper-?real/, rt)) depth *= 0.72;

  let grain = 0.12;
  if (has(/grain|grao|film|analog|35mm|cinematic/, rt, lt)) grain = 0.17;
  if (has(/clean|digital|noiseless|limpo/, rt)) grain = 0.06;

  let bloom = 0.9;
  if (has(/halation|bloom|glow|volumetric|god ?rays|raios|luz suave/, rt, lt)) bloom = 1.4;
  if (has(/hard light|contraluz forte|harsh/, lt)) bloom = 1.15;

  let contrast = 1;
  if (has(/high contrast|contraste|dramatic|dramatico|chiaroscuro|moody/, rt, lt)) contrast = 1.3;
  if (has(/flat|soft|low contrast|suave|pastel/, rt, lt)) contrast = 0.78;

  let chroma = 1;
  if (has(/anamorphic|lens|aberration|aberracao|cinelente/, rt)) chroma = 1.6;
  if (has(/clinical|clean|digital/, rt)) chroma = 0.5;

  let rimLight = 1;
  if (has(/rim ?light|contraluz|backlit|silhueta|golden hour|hora dourada/, rt, lt)) rimLight = 1.4;
  if (has(/frontal|flat light|even light/, lt)) rimLight = 0.65;

  let vignette = 1;
  if (has(/vignette|vinheta|moody|dark|noturno/, rt, lt)) vignette = 1.25;

  let hour: ArtDirection["realism"]["hour"] = null;
  if (has(/golden hour|hora dourada|sunrise|nascer do sol|sunset|por do sol|amber|warm sun/, lt, rt)) hour = "golden";
  else if (has(/blue hour|dusk|entardecer|noturno|night|twilight/, lt, rt)) hour = "dusk";
  else if (has(/daylight|dia|overcast|natural light|luz natural/, lt)) hour = "daylight";

  let motionPace = 1;
  if (has(/slow|lento|drift|hold|contemplativo|parallax/, mt)) motionPace = 0.7;
  if (has(/fast|rapido|dynamic|dinamico|whip|snap|energetic/, mt)) motionPace = 1.4;

  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  return {
    depth: clamp(depth * tierBoost, 0.5, 2),
    grain: clamp(grain * (2 - tierBoost), 0.03, 0.3),
    bloom: clamp(bloom * tierBoost, 0.4, 2),
    contrast: clamp(contrast, 0.6, 1.6),
    chroma: clamp(chroma, 0.2, 2),
    rimLight: clamp(rimLight, 0.4, 1.8),
    vignette: clamp(vignette, 0.5, 1.6),
    hour,
    forbidden,
    motionPace: clamp(motionPace, 0.5, 1.8),
  };
}
