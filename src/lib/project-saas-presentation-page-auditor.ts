/**
 * Nexora — SAAS_PRESENTATION_PAGE_QUALITY
 * Auditoria exclusiva da página pública de apresentação (Landing) SaaS.
 * Não bloqueia criação do SaaS. Serve como métrica de qualidade da camada
 * de apresentação, com dois níveis: PASS (tudo ok) ou NEEDS_IMPROVEMENT.
 *
 * Valida:
 *  - Headline comercial presente (não é rótulo técnico).
 *  - Mínimo de 3 imagens contextuais.
 *  - Sem labels internos ("Home", "Hero", "Benefits", ...).
 *  - CTA principal funcionando (/signup).
 *  - Conteúdo específico (não puramente genérico).
 *  - Estrutura comercial mínima (benefícios / features / prova social / cta).
 */

export type LandingSection = {
  kind: string;
  title?: string;
  props?: Record<string, unknown> | undefined;
};

export type SaaSPresentationPageAudit = {
  ok: boolean;
  status: "PASS" | "NEEDS_IMPROVEMENT";
  imageCount: number;
  errors: string[];
  warnings: string[];
};

const TECHNICAL_LABELS = [
  "home", "hero", "benefits", "features",
  "how it works", "how-it-works", "pricing", "faq", "cta",
];

const GENERIC_PHRASES = [
  "mais organização",
  "menos retrabalho",
  "mais produtividade",
  "menos trabalho",
  "a plataforma completa para o seu negócio",
  "aumentei minha produtividade",
];

function textBlob(sections: LandingSection[]): string {
  const parts: string[] = [];
  for (const s of sections) {
    if (typeof s.title === "string") parts.push(s.title);
    const p = s.props as { subtitle?: unknown; items?: unknown } | undefined;
    if (typeof p?.subtitle === "string") parts.push(p.subtitle);
    if (Array.isArray(p?.items)) for (const it of p!.items as unknown[]) if (typeof it === "string") parts.push(it);
  }
  return parts.join(" | ").toLowerCase();
}

function collectImages(sections: LandingSection[]): string[] {
  const out = new Set<string>();
  for (const s of sections) {
    const img = (s.props as { image?: unknown } | undefined)?.image;
    if (typeof img === "string" && img.length > 0) out.add(img);
  }
  return [...out];
}

export function auditSaaSPresentationPage(
  sections: LandingSection[],
  _opts: { nicheSlug?: string | null } = {},
): SaaSPresentationPageAudit {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Sem rótulos técnicos expostos.
  for (const s of sections) {
    const title = (s.title ?? "").trim().toLowerCase();
    if (title && TECHNICAL_LABELS.includes(title)) {
      errors.push(`SAAS_PRESENTATION_TECHNICAL_LABEL:${s.kind}:${s.title}`);
    }
  }

  // 2. Hero com headline comercial + CTA.
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  if (!hero) {
    errors.push("SAAS_PRESENTATION_HERO_MISSING");
  } else {
    const headline = (hero.title ?? "").trim();
    if (headline.length < 12 || TECHNICAL_LABELS.includes(headline.toLowerCase())) {
      errors.push("SAAS_PRESENTATION_HEADLINE_MISSING");
    }
    const primaryCta = (hero.props as { primaryCta?: { label?: string; href?: string } } | undefined)?.primaryCta;
    if (!primaryCta?.label || !primaryCta?.href) {
      errors.push("SAAS_PRESENTATION_CTA_MISSING");
    } else if (primaryCta.href !== "/signup") {
      warnings.push(`SAAS_PRESENTATION_CTA_HREF_UNEXPECTED:${primaryCta.href}`);
    }
  }

  // 3. Mínimo de 3 imagens.
  const images = collectImages(sections);
  if (images.length < 3) errors.push(`SAAS_PRESENTATION_IMAGES_INSUFFICIENT:${images.length}`);

  // 4. Estrutura comercial mínima.
  const kinds = new Set(sections.map((s) => (s.kind || "").toLowerCase()));
  const commercial = ["benefits", "features", "how-it-works", "testimonials", "cta", "pricing"].filter((k) => kinds.has(k));
  if (commercial.length < 3) errors.push("SAAS_PRESENTATION_STRUCTURE_INCOMPLETE");

  // 5. Conteúdo específico — não puramente genérico.
  const blob = textBlob(sections);
  const genericHits = GENERIC_PHRASES.filter((g) => blob.includes(g));
  if (genericHits.length >= 2) {
    errors.push(`SAAS_PRESENTATION_CONTENT_TOO_GENERIC:${genericHits.join("|")}`);
  } else if (genericHits.length === 1) {
    warnings.push(`SAAS_PRESENTATION_GENERIC_HINT:${genericHits[0]}`);
  }

  const ok = errors.length === 0;
  return {
    ok,
    status: ok ? "PASS" : "NEEDS_IMPROVEMENT",
    imageCount: images.length,
    errors,
    warnings,
  };
}

export const SAAS_PRESENTATION_PAGE_DIRECTIVE = `═══ SAAS_PRESENTATION_PAGE_QUALITY ═══
A página pública do SaaS deve parecer página de venda profissional,
adaptada ao nicho. Nunca expor rótulos técnicos ("Home", "Hero",
"Benefits", "Features", "How-it-works", "Pricing", "FAQ", "CTA").
Obrigatório: headline comercial (>=12 chars), CTA para /signup,
mínimo 3 imagens contextuais e estrutura comercial (benefícios,
funcionalidades, prova social, chamada final).`;
