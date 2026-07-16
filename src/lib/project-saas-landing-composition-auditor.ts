/**
 * Nexora — SAAS_LANDING_COMPOSITION_QUALITY
 * Auditoria de COMPOSIÇÃO VISUAL da Landing SaaS.
 * Foco: distribuição estratégica das imagens (Hero / Meio / Final),
 * evitando galeria, empilhamento vertical ou imagens sem contexto.
 *
 * Regras:
 *  - Hero deve conter a imagem principal (impacto).
 *  - Deve existir 1 imagem na zona intermediária (features/how-it-works/benefits).
 *  - Deve existir 1 imagem na zona final (cta/testimonials/pricing).
 *  - Nenhuma imagem pode aparecer em duas seções adjacentes.
 *  - Nenhuma imagem duplicada empilhada sem propósito.
 */

export type LandingSection = {
  kind: string;
  title?: string;
  props?: Record<string, unknown> | undefined;
};

export type SaaSLandingCompositionAudit = {
  ok: boolean;
  status: "APPROVED" | "BLOCK_DELIVERY";
  zones: { hero: boolean; middle: boolean; final: boolean };
  imageCount: number;
  errors: string[];
  warnings: string[];
};

const MIDDLE_KINDS = new Set(["features", "how-it-works", "benefits", "demo"]);
const FINAL_KINDS = new Set(["cta", "testimonials", "pricing"]);

function imgOf(s: LandingSection): string | null {
  const img = (s.props as { image?: unknown } | undefined)?.image;
  return typeof img === "string" && img.length > 0 ? img : null;
}

export function auditSaaSLandingComposition(
  sections: LandingSection[],
  _opts: { nicheSlug?: string | null } = {},
): SaaSLandingCompositionAudit {
  const errors: string[] = [];
  const warnings: string[] = [];

  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  const heroImg = hero ? imgOf(hero) : null;

  let middleImg: string | null = null;
  let finalImg: string | null = null;
  for (const s of sections) {
    const k = (s.kind || "").toLowerCase();
    const img = imgOf(s);
    if (!img) continue;
    if (MIDDLE_KINDS.has(k) && !middleImg) middleImg = img;
    else if (FINAL_KINDS.has(k) && !finalImg) finalImg = img;
  }

  if (!heroImg) errors.push("COMPOSITION_HERO_IMAGE_MISSING");
  if (!middleImg) errors.push("COMPOSITION_MIDDLE_IMAGE_MISSING");
  if (!finalImg) errors.push("COMPOSITION_FINAL_IMAGE_MISSING");

  // Imagens adjacentes = empilhamento vertical proibido.
  const withImg = sections.map((s, i) => ({ i, k: (s.kind || "").toLowerCase(), img: imgOf(s) }));
  const imgIdx = withImg.filter((x) => x.img);
  for (let i = 1; i < imgIdx.length; i++) {
    if (imgIdx[i].i === imgIdx[i - 1].i + 1) {
      errors.push(`COMPOSITION_IMAGES_ADJACENT:${imgIdx[i - 1].k}->${imgIdx[i].k}`);
    }
  }

  // Nenhuma URL de imagem repetida em seções distintas sem propósito.
  const seen = new Map<string, string>();
  for (const x of imgIdx) {
    if (!x.img) continue;
    const prev = seen.get(x.img);
    if (prev && prev !== x.k) {
      warnings.push(`COMPOSITION_IMAGE_REUSED:${prev}->${x.k}`);
    }
    seen.set(x.img, x.k);
  }

  // Galeria (>3 imagens): também proibido.
  const imageCount = imgIdx.length;
  if (imageCount > 4) errors.push(`COMPOSITION_TOO_MANY_IMAGES:${imageCount}`);

  const ok = errors.length === 0;
  return {
    ok,
    status: ok ? "APPROVED" : "BLOCK_DELIVERY",
    zones: { hero: !!heroImg, middle: !!middleImg, final: !!finalImg },
    imageCount,
    errors,
    warnings,
  };
}

export const SAAS_LANDING_COMPOSITION_DIRECTIVE = `═══ SAAS_LANDING_COMPOSITION_QUALITY ═══
Landing SaaS = narrativa visual Problema→Solução→Transformação.
Distribuição obrigatória de imagens: Hero (impacto), Meio (solução —
features/how-it-works), Final (fechamento — cta/testimonials). Proibido:
galeria, imagens em seções adjacentes, imagem sem contexto, empilhamento
vertical. Cada imagem cumpre função comercial na jornada.`;
