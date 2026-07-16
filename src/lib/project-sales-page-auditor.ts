/**
 * Nexora — Sales Page Quality (auditor da Landing SaaS).
 *
 * Bloqueia apenas quando o essencial da página de venda está ausente:
 *  - Hero sem headline;
 *  - Hero sem CTA primário;
 *  - Landing sem imagem quando o nicho exige (visualNiche === true);
 *  - Conteúdo genérico ("mais organização", "menos retrabalho", "produtividade")
 *    quando o nicho fornece copy própria.
 *
 * Campos opcionais (pain, promise, differentiators, socialProof) NÃO
 * bloqueiam — o auditor só emite aviso.
 */

export type LandingSection = {
  kind: string;
  title?: string;
  props?: Record<string, unknown> | undefined;
};

export type SalesPageAudit = {
  ok: boolean;
  status: "APPROVED" | "BLOCK_DELIVERY";
  errors: string[];
  warnings: string[];
};

const GENERIC_PHRASES = [
  "mais organização",
  "menos retrabalho",
  "aumentei minha produtividade",
  "mais produtividade",
  "simples de usar do primeiro dia",
  "suporte excelente",
];

const NICHES_REQUIRING_IMAGE = new Set([
  "veterinaria", "petshop", "pet", "barbearia", "salao", "restaurante",
  "academia", "clinica", "imobiliaria", "mercado",
]);

export function auditSalesPageQuality(
  sections: LandingSection[],
  opts: { nicheSlug?: string | null } = {},
): SalesPageAudit {
  const errors: string[] = [];
  const warnings: string[] = [];
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  if (!hero) {
    errors.push("SALES_MISSING_HERO");
  } else {
    const headline = (hero.title ?? "").trim();
    if (!headline || /^home$/i.test(headline)) errors.push("SALES_HERO_HEADLINE_MISSING");
    const primaryCta = (hero.props as { primaryCta?: { label?: string; href?: string } } | undefined)?.primaryCta;
    if (!primaryCta?.label || !primaryCta?.href) errors.push("SALES_HERO_CTA_MISSING");
  }

  const niche = (opts.nicheSlug ?? "").toLowerCase();
  if (niche && NICHES_REQUIRING_IMAGE.has(niche)) {
    const hasImage = sections.some((s) => {
      const img = (s.props as { image?: unknown } | undefined)?.image;
      return typeof img === "string" && img.length > 0;
    });
    if (!hasImage) errors.push("SALES_LANDING_IMAGE_MISSING");
  }

  // Detecta conteúdo 100% genérico.
  const textBlob: string[] = [];
  for (const s of sections) {
    const items = (s.props as { items?: unknown } | undefined)?.items;
    if (Array.isArray(items)) for (const it of items) if (typeof it === "string") textBlob.push(it);
    if (typeof s.title === "string") textBlob.push(s.title);
  }
  const blob = textBlob.join(" | ").toLowerCase();
  const hits = GENERIC_PHRASES.filter((p) => blob.includes(p));
  if (hits.length >= 3) errors.push("SALES_CONTENT_TOO_GENERIC");
  else if (hits.length > 0) warnings.push(`generic-copy:${hits.join(",")}`);

  const ok = errors.length === 0;
  return { ok, status: ok ? "APPROVED" : "BLOCK_DELIVERY", errors, warnings };
}

export const SALES_PAGE_DIRECTIVE = `═══ SALES PAGE QUALITY ═══
Landing SaaS é página de venda, não template estrutural.
Hero deve ter headline persuasiva + CTA primário. Nichos visuais
(veterinária, pet, restaurante, academia, clínica…) exigem imagem
contextual. Conteúdo puramente genérico ("mais organização" etc.)
reprova. Campos persuasivos (pain, promise, differentiators, socialProof)
são opt-in — quando existem, o composer usa; quando faltam, não bloqueia.`;
