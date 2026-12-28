/**
 * Nexora — SAAS_LANDING_VISUAL_QUALITY
 * Garante que a Landing SaaS parece uma página de venda:
 *  - Sem rótulos técnicos ("Home", "Hero", "Benefits", "Features",
 *    "How it works", "Pricing", "FAQ", "CTA") expostos como títulos.
 *  - Mínimo de 3 imagens distintas.
 *  - Hero com imagem + headline persuasiva + CTA.
 *  - Imagens compatíveis com o nicho (via curadoria já feita no composer).
 */

export type LandingSection = {
  kind: string;
  title?: string;
  props?: Record<string, unknown> | undefined;
};

export type SaaSLandingVisualAudit = {
  ok: boolean;
  status: "APPROVED" | "BLOCK_DELIVERY";
  imageCount: number;
  errors: string[];
  warnings: string[];
};

const FORBIDDEN_LABELS = [
  "home", "hero", "benefits", "features",
  "how it works", "how-it-works", "pricing", "faq", "cta",
  "serviços", "funcionalidades", "benefícios", "preços", "perguntas",
];


function collectImages(sections: LandingSection[]): string[] {
  const out = new Set<string>();
  for (const s of sections) {
    const img = (s.props as { image?: unknown } | undefined)?.image;
    if (typeof img === "string" && img.length > 0) out.add(img);
  }
  return [...out];
}

export function auditSaaSLandingVisualQuality(
  sections: LandingSection[],
  _opts: { nicheSlug?: string | null } = {},
): SaaSLandingVisualAudit {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Sem rótulos técnicos expostos.
  for (const s of sections) {
    const title = (s.title ?? "").trim().toLowerCase();
    if (!title) continue;
    if (FORBIDDEN_LABELS.includes(title)) {
      errors.push(`SAAS_LANDING_TECHNICAL_LABEL:${s.kind}:${s.title}`);
    }
  }

  // 2. Mínimo de 3 imagens distintas.
  const images = collectImages(sections);
  if (images.length < 3) errors.push(`SAAS_LANDING_IMAGES_INSUFFICIENT:${images.length}`);

  // 3. Hero com imagem, headline e CTA.
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  if (!hero) {
    errors.push("SAAS_LANDING_HERO_MISSING");
  } else {
    const headline = (hero.title ?? "").trim();
    if (!headline || FORBIDDEN_LABELS.includes(headline.toLowerCase())) {
      errors.push("SAAS_LANDING_HERO_COPY_MISSING");
    }
    const heroImg = (hero.props as { image?: unknown } | undefined)?.image;
    if (typeof heroImg !== "string" || heroImg.length === 0) {
      errors.push("SAAS_LANDING_HERO_IMAGE_MISSING");
    }
    const primaryCta = (hero.props as { primaryCta?: { label?: string; href?: string } } | undefined)?.primaryCta;
    if (!primaryCta?.label || !primaryCta?.href) errors.push("SAAS_LANDING_HERO_CTA_MISSING");
  }

  // 4. Aparência comercial: precisa de pelo menos benefits/features/testimonials/cta com título.
  const commercialKinds = new Set(
    sections
      .filter((s) => typeof s.title === "string" && s.title.trim().length > 0)
      .map((s) => (s.kind || "").toLowerCase()),
  );
  const commercialHits = ["benefits", "features", "how-it-works", "testimonials", "cta"]
    .filter((k) => commercialKinds.has(k));
  if (commercialHits.length < 3) errors.push("SAAS_LANDING_STRUCTURE_INCOMPLETE");

  const ok = errors.length === 0;
  return {
    ok,
    status: ok ? "APPROVED" : "BLOCK_DELIVERY",
    imageCount: images.length,
    errors,
    warnings,
  };
}

export const SAAS_LANDING_VISUAL_DIRECTIVE = `═══ SAAS_LANDING_VISUAL_QUALITY ═══
Landing SaaS = página de venda, não template técnico.
Proibido expor rótulos técnicos ("Home", "Hero", "Benefits", "Features",
"How it works", "Pricing", "FAQ", "CTA") como títulos de seção.
Obrigatório: mínimo 3 imagens contextuais do nicho, Hero com imagem +
headline persuasiva + CTA primário, aparência comercial (benefícios,
funcionalidades, prova social, chamada final).`;
