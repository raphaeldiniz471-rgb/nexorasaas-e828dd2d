/**
 * Nexora — Premium Landing Experience Audit Engine (Etapa: apresentação).
 *
 * Descobre por que a landing dos SaaS gerados parece "print com texto por
 * cima" em vez de uma página real de produto. Analisa a composição, o
 * design system, a tipografia, o layout, a visualização do produto, a
 * responsividade e o funil de conversão. Nunca altera o Documento Mestre;
 * apenas propõe/aplica correções em manifests de apresentação.
 *
 * Uso: chamado pelo Enterprise Quality Engine antes do score final.
 */
import type { FrontendManifest } from "./frontend-engine.server";
import type { MasterDocument } from "./master-document.server";

export type LandingSection = {
  kind: string;
  title?: string;
  props?: Record<string, unknown> | undefined;
};

export type PremiumLandingCategory =
  | "visual_composition"
  | "typography"
  | "layout"
  | "product_presentation"
  | "ux"
  | "conversion";

export type PremiumLandingIssue = {
  id: string;
  category: PremiumLandingCategory;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  rootCause: string;
  fixHint: string;
};

export type PremiumLandingRepair = {
  target: "frontend_manifest" | "ux_manifest" | "component_structure" | "design_tokens" | "layout_rules";
  action: string;
  applied: boolean;
};

export type PremiumLandingScore = Record<PremiumLandingCategory, number>;

export type PremiumLandingAuditReport = {
  origin: "master_document";
  niche: string | null;
  status: "PREMIUM" | "NEEDS_REPAIR" | "BLOCK_DELIVERY";
  score: number;
  byCategory: PremiumLandingScore;
  issues: PremiumLandingIssue[];
  repairs: PremiumLandingRepair[];
  passed: string[];
};

const TECHNICAL_LABELS = new Set([
  "home", "hero", "benefits", "features",
  "how it works", "how-it-works", "pricing", "faq", "cta",
]);

const GENERIC_PHRASES = [
  "mais organização", "menos retrabalho", "mais produtividade",
  "a plataforma completa", "solução completa", "transforme seu negócio",
];

const SAAS_PATTERN_KINDS = [
  "hero", "features", "how-it-works", "benefits",
  "testimonials", "pricing", "faq", "cta",
];

function textOf(s: LandingSection): string {
  const parts: string[] = [];
  if (s.title) parts.push(s.title);
  const p = s.props as { subtitle?: unknown; description?: unknown; items?: unknown } | undefined;
  if (typeof p?.subtitle === "string") parts.push(p.subtitle);
  if (typeof p?.description === "string") parts.push(p.description);
  if (Array.isArray(p?.items)) for (const it of p!.items as unknown[]) if (typeof it === "string") parts.push(it);
  return parts.join(" ");
}

function hasImage(s: LandingSection): boolean {
  const img = (s.props as { image?: unknown } | undefined)?.image;
  return typeof img === "string" && img.length > 0;
}

function hasRealComponent(s: LandingSection): boolean {
  const p = (s.props ?? {}) as Record<string, unknown>;
  return Boolean(p.mockup || p.dashboardPreview || p.uiPreview || p.stats || p.metrics || p.chips || p.cards);
}

// ─────────────────────────────────────────────────────────────────────────
// Auditores por categoria
// ─────────────────────────────────────────────────────────────────────────
function auditVisualComposition(sections: LandingSection[]): PremiumLandingIssue[] {
  const issues: PremiumLandingIssue[] = [];
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  if (hero) {
    const heroImg = hasImage(hero);
    const heroReal = hasRealComponent(hero);
    if (heroImg && !heroReal) {
      issues.push({
        id: "COMPOSITION_HERO_TEXT_OVER_IMAGE",
        category: "visual_composition",
        severity: "critical",
        description: "Hero apresenta texto sobreposto a imagem, sem composição real.",
        rootCause: "Frontend manifest gera hero como background+overlay, não como grid com componentes reais.",
        fixHint: "Trocar hero para layout em 2 colunas: copy à esquerda, mockup/dashboard à direita, chips/stats reais.",
      });
    }
    if (!heroReal) {
      issues.push({
        id: "COMPOSITION_HERO_NO_REAL_COMPONENTS",
        category: "visual_composition",
        severity: "high",
        description: "Hero não expõe componentes reais (chips, cards, stats, mockup).",
        rootCause: "Composer não injeta artefatos visuais do produto no hero.",
        fixHint: "Adicionar chips de benefícios, floating cards com stats e mockup do dashboard.",
      });
    }
  }
  // Imagens adjacentes = empilhamento vertical.
  const imgIdx = sections.map((s, i) => ({ i, img: hasImage(s) })).filter((x) => x.img);
  for (let i = 1; i < imgIdx.length; i++) {
    if (imgIdx[i].i === imgIdx[i - 1].i + 1) {
      issues.push({
        id: "COMPOSITION_IMAGES_ADJACENT",
        category: "visual_composition",
        severity: "high",
        description: "Duas seções adjacentes com imagem — parece galeria/print.",
        rootCause: "Falta ritmo de composição entre seções.",
        fixHint: "Intercalar seções com componentes UI (features grid, stats, testimonials text).",
      });
      break;
    }
  }
  return issues;
}

function auditTypography(sections: LandingSection[]): PremiumLandingIssue[] {
  const issues: PremiumLandingIssue[] = [];
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  const headline = (hero?.title ?? "").trim();
  if (!headline || headline.length < 18) {
    issues.push({
      id: "TYPOGRAPHY_HEADLINE_WEAK",
      category: "typography",
      severity: "high",
      description: "Headline curto ou ausente — sem impacto.",
      rootCause: "Copywriter não recebeu peso semântico do briefing para o hero.",
      fixHint: "Gerar headline >=18 chars com verbo de ação e diferencial do MD.",
    });
  }
  if (headline && TECHNICAL_LABELS.has(headline.toLowerCase())) {
    issues.push({
      id: "TYPOGRAPHY_TECHNICAL_LABEL",
      category: "typography",
      severity: "critical",
      description: "Rótulo técnico exposto como título ('Hero', 'Home', etc.).",
      rootCause: "Renderer usa `kind` como fallback de título.",
      fixHint: "Forçar copywriter a preencher `title` semanticamente antes do render.",
    });
  }
  for (const s of sections) {
    const t = (s.title ?? "").trim().toLowerCase();
    if (t && TECHNICAL_LABELS.has(t)) {
      issues.push({
        id: `TYPOGRAPHY_SECTION_TECHNICAL_LABEL:${s.kind}`,
        category: "typography",
        severity: "high",
        description: `Seção "${s.kind}" com título técnico.`,
        rootCause: "Fallback textual expõe categoria do bloco.",
        fixHint: "Copywriter deve reescrever com linguagem do nicho.",
      });
    }
  }
  return issues;
}

function auditLayout(sections: LandingSection[]): PremiumLandingIssue[] {
  const issues: PremiumLandingIssue[] = [];
  if (sections.length < 5) {
    issues.push({
      id: "LAYOUT_TOO_FEW_SECTIONS",
      category: "layout",
      severity: "high",
      description: "Landing com menos de 5 seções — falta ritmo.",
      rootCause: "Composer não materializou seções obrigatórias.",
      fixHint: "Adicionar features, how-it-works, testimonials, cta antes da entrega.",
    });
  }
  const kinds = new Set(sections.map((s) => (s.kind || "").toLowerCase()));
  const missing = SAAS_PATTERN_KINDS.filter((k) => !kinds.has(k));
  if (missing.length >= 4) {
    issues.push({
      id: "LAYOUT_SAAS_PATTERN_MISSING",
      category: "layout",
      severity: "high",
      description: `Padrões SaaS ausentes: ${missing.join(", ")}.`,
      rootCause: "Frontend manifest não segue arquitetura Apple/Stripe/Linear.",
      fixHint: "Materializar seções faltantes via composer.",
    });
  }
  return issues;
}

function auditProductPresentation(sections: LandingSection[]): PremiumLandingIssue[] {
  const issues: PremiumLandingIssue[] = [];
  const realCount = sections.filter(hasRealComponent).length;
  if (realCount < 2) {
    issues.push({
      id: "PRODUCT_NO_REAL_UI",
      category: "product_presentation",
      severity: "critical",
      description: "SaaS não é apresentado como produto real (sem mockups/dashboards/stats).",
      rootCause: "Landing engine trata SaaS como brochure, não como software.",
      fixHint: "Injetar prévia real do dashboard, cards de features com screenshots e KPIs animados.",
    });
  }
  const imgOnly = sections.filter((s) => hasImage(s) && !hasRealComponent(s)).length;
  if (imgOnly >= 3) {
    issues.push({
      id: "PRODUCT_IMAGE_HEAVY",
      category: "product_presentation",
      severity: "high",
      description: "Landing dominada por imagens decorativas.",
      rootCause: "Composer prioriza image props em vez de componentes estruturais.",
      fixHint: "Reduzir imagens genéricas; substituir por componentes reais (feature grid, mockup).",
    });
  }
  return issues;
}

function auditUX(sections: LandingSection[], fe: FrontendManifest | null): PremiumLandingIssue[] {
  const issues: PremiumLandingIssue[] = [];
  if (fe && !fe.landingIntegrated) {
    issues.push({
      id: "UX_LANDING_DISCONNECTED",
      category: "ux",
      severity: "critical",
      description: "Landing não conectada ao Frontend Manifest.",
      rootCause: "Frontend engine não integrou a landing ao design system do produto.",
      fixHint: "Marcar landingIntegrated=true e aplicar tokens do produto na landing.",
    });
  }
  // Responsivo: sinal fraco — sem hero com props mobile/desktop.
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  const p = hero?.props as { layout?: unknown } | undefined;
  if (hero && !p?.layout) {
    issues.push({
      id: "UX_HERO_LAYOUT_HINT_MISSING",
      category: "ux",
      severity: "medium",
      description: "Hero sem hint de layout (split/stacked) — responsividade ambígua.",
      rootCause: "Composer não define `props.layout`.",
      fixHint: "Definir layout='split' desktop / 'stacked' mobile.",
    });
  }
  return issues;
}

function auditConversion(sections: LandingSection[]): PremiumLandingIssue[] {
  const issues: PremiumLandingIssue[] = [];
  const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
  const cta = (hero?.props as { primaryCta?: { label?: string; href?: string } } | undefined)?.primaryCta;
  if (!cta?.label || !cta?.href) {
    issues.push({
      id: "CONVERSION_HERO_CTA_MISSING",
      category: "conversion",
      severity: "critical",
      description: "Hero sem CTA primário.",
      rootCause: "Composer não injetou CTA vinculado a /signup.",
      fixHint: "Adicionar primaryCta com href='/signup' e label persuasivo.",
    });
  } else if (cta.href !== "/signup") {
    issues.push({
      id: "CONVERSION_CTA_WRONG_TARGET",
      category: "conversion",
      severity: "medium",
      description: `CTA aponta para ${cta.href} em vez de /signup.`,
      rootCause: "Router SaaS 3-layers exige /signup como conversão principal.",
      fixHint: "Trocar href do primaryCta para /signup.",
    });
  }
  const blob = sections.map(textOf).join(" ").toLowerCase();
  const generic = GENERIC_PHRASES.filter((g) => blob.includes(g));
  if (generic.length >= 2) {
    issues.push({
      id: "CONVERSION_GENERIC_VALUE_PROP",
      category: "conversion",
      severity: "high",
      description: `Proposta de valor genérica: ${generic.join(", ")}.`,
      rootCause: "Copywriter usou fallback em vez do briefing.",
      fixHint: "Reescrever benefícios usando problem/objective/differentials do MD.",
    });
  }
  return issues;
}

// ─────────────────────────────────────────────────────────────────────────
// Auto Repair
// ─────────────────────────────────────────────────────────────────────────
function autoRepair(
  issues: PremiumLandingIssue[],
  sections: LandingSection[],
  fe: FrontendManifest | null,
): { fixed: Set<string>; repairs: PremiumLandingRepair[] } {
  const fixed = new Set<string>();
  const repairs: PremiumLandingRepair[] = [];

  for (const it of issues) {
    switch (it.id) {
      case "UX_LANDING_DISCONNECTED":
        if (fe) {
          fe.landingIntegrated = true;
          repairs.push({ target: "frontend_manifest", action: "landingIntegrated=true", applied: true });
          fixed.add(it.id);
        }
        break;
      case "UX_HERO_LAYOUT_HINT_MISSING": {
        const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
        if (hero) {
          hero.props = { ...(hero.props ?? {}), layout: "split" };
          repairs.push({ target: "layout_rules", action: "hero.props.layout='split'", applied: true });
          fixed.add(it.id);
        }
        break;
      }
      case "CONVERSION_CTA_WRONG_TARGET": {
        const hero = sections.find((s) => (s.kind || "").toLowerCase() === "hero");
        const cta = (hero?.props as { primaryCta?: { label?: string; href?: string } } | undefined)?.primaryCta;
        if (hero && cta) {
          cta.href = "/signup";
          hero.props = { ...(hero.props ?? {}), primaryCta: cta };
          repairs.push({ target: "component_structure", action: "hero.primaryCta.href='/signup'", applied: true });
          fixed.add(it.id);
        }
        break;
      }
      case "TYPOGRAPHY_TECHNICAL_LABEL":
      case "COMPOSITION_HERO_NO_REAL_COMPONENTS":
      case "PRODUCT_NO_REAL_UI":
        // Reparo estrutural exige copywriter/composer — apenas sinaliza para o pipeline reprocessar.
        repairs.push({ target: "component_structure", action: `flag_regen:${it.id}`, applied: false });
        break;
      default:
        break;
    }
  }
  return { fixed, repairs };
}

// ─────────────────────────────────────────────────────────────────────────
// API pública
// ─────────────────────────────────────────────────────────────────────────
export function buildPremiumLandingAudit(input: {
  md: MasterDocument | null;
  frontend: FrontendManifest | null;
  sections: LandingSection[];
}): PremiumLandingAuditReport {
  const { md, frontend, sections } = input;
  const safeSections = Array.isArray(sections) ? sections : [];

  const all: PremiumLandingIssue[] = [
    ...auditVisualComposition(safeSections),
    ...auditTypography(safeSections),
    ...auditLayout(safeSections),
    ...auditProductPresentation(safeSections),
    ...auditUX(safeSections, frontend),
    ...auditConversion(safeSections),
  ];

  const { fixed, repairs } = autoRepair(all, safeSections, frontend);
  const remaining = all.filter((i) => !fixed.has(i.id));

  // Score por categoria (100 - penalidade por severidade).
  const weight: Record<PremiumLandingIssue["severity"], number> = {
    critical: 40, high: 20, medium: 10, low: 5,
  };
  const cats: PremiumLandingCategory[] = [
    "visual_composition", "typography", "layout", "product_presentation", "ux", "conversion",
  ];
  const byCategory = {} as PremiumLandingScore;
  for (const c of cats) {
    const penalty = remaining.filter((i) => i.category === c).reduce((s, i) => s + weight[i.severity], 0);
    byCategory[c] = Math.max(0, 100 - penalty);
  }
  const score = Math.round(cats.reduce((s, c) => s + byCategory[c], 0) / cats.length);
  const hasCritical = remaining.some((i) => i.severity === "critical");
  const status: PremiumLandingAuditReport["status"] =
    hasCritical ? "BLOCK_DELIVERY" : score >= 90 ? "PREMIUM" : "NEEDS_REPAIR";

  const passed = cats.filter((c) => byCategory[c] === 100).map((c) => `category:${c}`);

  return {
    origin: "master_document",
    niche: (md?.identity?.niche as string | null) ?? null,
    status,
    score,
    byCategory,
    issues: remaining,
    repairs,
    passed,
  };
}

export function auditPremiumLanding(report: PremiumLandingAuditReport): { ok: boolean; errors: string[]; warnings: string[] } {
  const errors = report.issues
    .filter((i) => i.severity === "critical" || i.severity === "high")
    .map((i) => `[premium_landing:${i.category}] ${i.id}: ${i.description}`);
  const warnings = report.issues
    .filter((i) => i.severity === "medium" || i.severity === "low")
    .map((i) => `[premium_landing:${i.category}] ${i.id}: ${i.description}`);
  return { ok: report.status === "PREMIUM", errors, warnings };
}

export const PREMIUM_LANDING_DIRECTIVE = `═══ PREMIUM LANDING EXPERIENCE ═══
Landing SaaS = página de produto real (Apple/Stripe/Linear/Framer/Notion/OpenAI).
Proibido: texto sobre imagem, hero decorativo, rótulos técnicos, blocos sem
composição, imagens adjacentes, proposta genérica. Obrigatório: hero em grid
com mockup real, chips/stats, tipografia com hierarquia, padrões SaaS
(features, how-it-works, benefits, testimonials, pricing, faq, cta),
componentes reais do produto, CTA para /signup, responsividade split/stacked.
Score >=90 e zero críticos = PREMIUM.`;
