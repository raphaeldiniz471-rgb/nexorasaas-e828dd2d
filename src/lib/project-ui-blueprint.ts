/**
 * Marco 3 — UI Blueprint Engine (Design System determinístico por nicho).
 *
 * Cada NichePack gera um UIBlueprint completo: theme, landing, dashboard,
 * component library, navegação e estratégia de imagens. O LLM só preenche
 * conteúdo textual — layout/componentes vêm daqui.
 *
 * Fluxo: resolveUIBlueprint() → renderUIBlueprint() → auditUIBlueprint().
 * Reprovação dispara BLOCK_DELIVERY com códigos UI_BLUEPRINT_MISMATCH,
 * WRONG_THEME, WRONG_LAYOUT, WRONG_COMPONENT, WRONG_IMAGE_CONTEXT,
 * WRONG_NAVIGATION_LAYOUT, GENERIC_UI, CROSS_NICHE_UI.
 */
import type { NichePack, NicheCategory } from "./niche-library.server";
import type { RenderedProject } from "./project-render-engine";

// ─── Tipos ──────────────────────────────────────────────────────────────
export type UITheme = {
  palette: { primary: string; secondary: string; accent: string; bg: string; fg: string };
  typography: { display: string; body: string };
  radius: string;
  shadow: string;
  spacing: string;
  gradient: string;
  iconStyle: string;
  photography: string;
  illustration: string;
};

export type UISection = {
  kind: string;
  component: string;
  layout: string;
  columns?: number;
  count?: number;
};

export type UIImageSlot = { context: string; purpose: string; section: string };

export type UILanding = {
  order: string[];
  sections: UISection[];
  images: UIImageSlot[];
  desktop: string;
  tablet: string;
  mobile: string;
};

export type UIDashboard = {
  sidebar: { component: string; items: string[] };
  topbar: { component: string; actions: string[] };
  order: string[];
  sections: UISection[];
  images: UIImageSlot[];
};

export type UIBlueprint = {
  niche: string;
  theme: UITheme;
  components: string[]; // biblioteca oficial usada
  landing: UILanding;
  dashboard: UIDashboard;
  navigation: { component: string; items: string[] };
  images: {
    hero: UIImageSlot; benefits: UIImageSlot[]; dashboard: UIImageSlot;
    login: UIImageSlot; signup: UIImageSlot; emptyState: UIImageSlot;
  };
};

// ─── Component Library oficial ──────────────────────────────────────────
export const OFFICIAL_COMPONENTS = [
  "HeroPremium", "BenefitCards", "FeatureGrid", "HowItWorksSteps",
  "TestimonialGrid", "PricingCards", "FaqAccordion", "CtaFinal",
  "Sidebar", "Topbar", "KPIGrid", "MetricCard", "ChartCard",
  "DataTable", "Timeline", "Calendar", "QuickActions", "ActivityFeed",
  "EmptyState", "Modal", "Drawer", "Toast", "StatsCard",
] as const;

// ─── Themes por categoria ───────────────────────────────────────────────
const THEMES: Record<NicheCategory, UITheme> = {
  saude: { palette: { primary: "#0ea5b7", secondary: "#0f766e", accent: "#22d3ee", bg: "#f8fafc", fg: "#0f172a" },
    typography: { display: "DM Serif Display", body: "Inter" }, radius: "xl", shadow: "soft", spacing: "spacious",
    gradient: "linear-gradient(135deg,#0ea5b7,#22d3ee)", iconStyle: "lucide-outline", photography: "clinical-clean", illustration: "medical-flat" },
  beleza: { palette: { primary: "#db2777", secondary: "#9d174d", accent: "#f472b6", bg: "#fdf2f8", fg: "#1f1023" },
    typography: { display: "Cormorant Garamond", body: "Karla" }, radius: "2xl", shadow: "elegant", spacing: "spacious",
    gradient: "linear-gradient(135deg,#db2777,#f472b6)", iconStyle: "lucide-outline", photography: "beauty-editorial", illustration: "beauty-line" },
  alimentacao: { palette: { primary: "#ea580c", secondary: "#9a3412", accent: "#fbbf24", bg: "#fffbeb", fg: "#1c1917" },
    typography: { display: "Playfair Display", body: "Nunito Sans" }, radius: "xl", shadow: "warm", spacing: "cozy",
    gradient: "linear-gradient(135deg,#ea580c,#fbbf24)", iconStyle: "lucide-outline", photography: "food-appetizing", illustration: "food-flat" },
  fitness: { palette: { primary: "#16a34a", secondary: "#14532d", accent: "#facc15", bg: "#0a0f0a", fg: "#f0fdf4" },
    typography: { display: "Bebas Neue", body: "Barlow" }, radius: "lg", shadow: "hard", spacing: "dense",
    gradient: "linear-gradient(135deg,#16a34a,#facc15)", iconStyle: "lucide-bold", photography: "fitness-action", illustration: "fitness-dynamic" },
  educacao: { palette: { primary: "#4f46e5", secondary: "#312e81", accent: "#a78bfa", bg: "#f5f3ff", fg: "#1e1b4b" },
    typography: { display: "Sora", body: "Manrope" }, radius: "xl", shadow: "soft", spacing: "cozy",
    gradient: "linear-gradient(135deg,#4f46e5,#a78bfa)", iconStyle: "lucide-outline", photography: "learning-bright", illustration: "edu-flat" },
  comercio: { palette: { primary: "#2563eb", secondary: "#1e3a8a", accent: "#f59e0b", bg: "#ffffff", fg: "#0f172a" },
    typography: { display: "Space Grotesk", body: "DM Sans" }, radius: "lg", shadow: "soft", spacing: "cozy",
    gradient: "linear-gradient(135deg,#2563eb,#f59e0b)", iconStyle: "lucide-outline", photography: "product-clean", illustration: "commerce-flat" },
  servicos: { palette: { primary: "#0f172a", secondary: "#334155", accent: "#38bdf8", bg: "#f8fafc", fg: "#0f172a" },
    typography: { display: "Urbanist", body: "Epilogue" }, radius: "xl", shadow: "soft", spacing: "cozy",
    gradient: "linear-gradient(135deg,#0f172a,#38bdf8)", iconStyle: "lucide-outline", photography: "service-professional", illustration: "service-flat" },
  outros: { palette: { primary: "#6366f1", secondary: "#4338ca", accent: "#22d3ee", bg: "#ffffff", fg: "#0f172a" },
    typography: { display: "Space Grotesk", body: "Inter" }, radius: "xl", shadow: "soft", spacing: "cozy",
    gradient: "linear-gradient(135deg,#6366f1,#22d3ee)", iconStyle: "lucide-outline", photography: "generic-professional", illustration: "generic-flat" },
};

// ─── Ordem canônica de seções ───────────────────────────────────────────
const LANDING_ORDER = ["hero", "benefits", "features", "how-it-works", "testimonials", "plans", "faq", "cta-final"];

const LANDING_COMPONENT: Record<string, { component: string; layout: string; columns?: number; count?: number }> = {
  "hero":          { component: "HeroPremium",       layout: "split-text-mockup" },
  "benefits":      { component: "BenefitCards",      layout: "grid-3-cards", columns: 3, count: 6 },
  "features":      { component: "FeatureGrid",       layout: "alternated-image-text", count: 4 },
  "how-it-works":  { component: "HowItWorksSteps",   layout: "steps-flow", count: 3 },
  "testimonials":  { component: "TestimonialGrid",   layout: "grid-3", columns: 3, count: 6 },
  "plans":         { component: "PricingCards",      layout: "pricing-3", columns: 3, count: 3 },
  "faq":           { component: "FaqAccordion",      layout: "accordion", count: 6 },
  "cta-final":     { component: "CtaFinal",          layout: "closing-cta" },
};

// ─── Resolver ───────────────────────────────────────────────────────────
export function resolveUIBlueprint(pack: NichePack): UIBlueprint {
  const theme = THEMES[pack.category ?? "outros"];
  const ctx = pack.key;

  const landingSections: UISection[] = LANDING_ORDER.map((k) => ({ kind: k, ...LANDING_COMPONENT[k] }));
  const landingImages: UIImageSlot[] = [
    { context: ctx, purpose: "hero-mockup", section: "hero" },
    ...[1, 2, 3].map((i) => ({ context: ctx, purpose: `benefit-${i}`, section: "benefits" })),
    ...[1, 2, 3].map((i) => ({ context: ctx, purpose: `feature-${i}`, section: "features" })),
  ];

  const dashOrder = ["kpi-grid", ...pack.charts, "activity-feed", "quick-actions"];
  const dashSections: UISection[] = [
    { kind: "kpi-grid", component: "KPIGrid", layout: "grid-4", columns: 4, count: pack.kpis.length || 4 },
    ...pack.charts.map((c) => ({ kind: c, component: "ChartCard", layout: c })),
    { kind: "activity-feed", component: "ActivityFeed", layout: "list" },
    { kind: "quick-actions", component: "QuickActions", layout: "grid-4" },
  ];

  return {
    niche: pack.key,
    theme,
    components: [...OFFICIAL_COMPONENTS],
    landing: {
      order: LANDING_ORDER,
      sections: landingSections,
      images: landingImages,
      desktop: "12-col-grid",
      tablet: "8-col-grid",
      mobile: "1-col-stack",
    },
    dashboard: {
      sidebar: { component: "Sidebar", items: pack.navigation.length ? pack.navigation : ["Painel", ...pack.modules] },
      topbar: { component: "Topbar", actions: ["search", "notifications", "profile"] },
      order: dashOrder,
      sections: dashSections,
      images: [{ context: ctx, purpose: "dashboard-illustration", section: "empty-state" }],
    },
    navigation: {
      component: "Sidebar",
      items: pack.navigation.length ? pack.navigation : ["Painel", ...pack.modules],
    },
    images: {
      hero:       { context: ctx, purpose: "hero-mockup", section: "hero" },
      benefits:   [1, 2, 3].map((i) => ({ context: ctx, purpose: `benefit-${i}`, section: "benefits" })),
      dashboard:  { context: ctx, purpose: "dashboard-illustration", section: "dashboard" },
      login:      { context: ctx, purpose: "login-side", section: "auth" },
      signup:     { context: ctx, purpose: "signup-side", section: "auth" },
      emptyState: { context: ctx, purpose: "empty-state", section: "empty-state" },
    },
  };
}

// ─── Renderer ───────────────────────────────────────────────────────────
export function renderUIBlueprint(pack: NichePack, project: RenderedProject): RenderedProject {
  const ui = resolveUIBlueprint(pack);

  // Aplica componentes/layout às seções da landing e dashboard já materializadas.
  const applyTo = (sections: RenderedProject["landing"]["sections"], defs: UISection[]) => {
    for (const s of sections) {
      const d = defs.find((x) => x.kind === s.kind);
      if (!d) continue;
      s.props = { ...(s.props ?? {}), component: d.component, layout: d.layout, columns: d.columns, count: d.count };
    }
  };
  applyTo(project.landing.sections, ui.landing.sections);
  applyTo(project.dashboard.sections, ui.dashboard.sections);

  // Anexa theme+ui no projeto (metadata determinística).
  (project as RenderedProject & { ui?: UIBlueprint }).ui = ui;
  return project;
}

// ─── Auditor ────────────────────────────────────────────────────────────
export type UIBlueprintAudit = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  errorCode: string | null;
  criticalErrors: string[];
  score: number;
};

const GENERIC_TOKENS = ["lorem", "placeholder", "example", "generic", "template"];

export function auditUIBlueprint(pack: NichePack | null, project: unknown): UIBlueprintAudit {
  const errors: string[] = [];
  const push = (code: string, msg: string) => errors.push(`${code}: ${msg}`);

  if (!pack) {
    return { status: "APPROVED", errorCode: null, criticalErrors: [], score: 100 };
  }

  const ui = (project as { ui?: UIBlueprint } | null)?.ui;
  if (!ui) {
    push("UI_BLUEPRINT_MISMATCH", "UIBlueprint ausente no projeto renderizado");
    return { status: "BLOCK_DELIVERY", errorCode: "UI_BLUEPRINT_MISMATCH", criticalErrors: errors, score: 0 };
  }

  const expected = resolveUIBlueprint(pack);

  // Theme
  if (ui.theme.palette.primary !== expected.theme.palette.primary
      || ui.theme.typography.display !== expected.theme.typography.display) {
    push("WRONG_THEME", `tema divergente do nicho ${pack.key}`);
  }

  // Ordem da landing
  const orderOk = ui.landing.order.join("|") === expected.landing.order.join("|");
  if (!orderOk) push("WRONG_LAYOUT", "ordem das seções da landing incorreta");

  // Componentes oficiais
  for (const sec of ui.landing.sections) {
    if (!OFFICIAL_COMPONENTS.includes(sec.component as (typeof OFFICIAL_COMPONENTS)[number])) {
      push("WRONG_COMPONENT", `componente não oficial: ${sec.component}`);
    }
    const exp = expected.landing.sections.find((s) => s.kind === sec.kind);
    if (exp && exp.layout !== sec.layout) {
      push("WRONG_LAYOUT", `${sec.kind}: layout esperado=${exp.layout} got=${sec.layout}`);
    }
  }
  for (const sec of ui.dashboard.sections) {
    if (!OFFICIAL_COMPONENTS.includes(sec.component as (typeof OFFICIAL_COMPONENTS)[number])) {
      push("WRONG_COMPONENT", `dashboard componente não oficial: ${sec.component}`);
    }
  }

  // Imagens
  const allImgs = [
    ui.images.hero, ...ui.images.benefits, ui.images.dashboard,
    ui.images.login, ui.images.signup, ui.images.emptyState,
    ...ui.landing.images, ...ui.dashboard.images,
  ];
  for (const img of allImgs) {
    if (!img.context || img.context !== pack.key) {
      push("WRONG_IMAGE_CONTEXT", `imagem sem contexto do nicho (${img.purpose})`);
    }
  }

  // Navegação
  const expectedNav = expected.navigation.items.map((x) => x.toLowerCase()).sort().join("|");
  const gotNav = ui.navigation.items.map((x) => x.toLowerCase()).sort().join("|");
  if (expectedNav !== gotNav) {
    push("WRONG_NAVIGATION_LAYOUT", "itens de navegação divergem do NichePack");
  }

  // GENERIC_UI / CROSS_NICHE_UI
  const blob = JSON.stringify(ui).toLowerCase();
  for (const t of GENERIC_TOKENS) {
    if (blob.includes(t)) { push("GENERIC_UI", `token genérico detectado: ${t}`); break; }
  }
  if (ui.niche !== pack.key) {
    push("CROSS_NICHE_UI", `niche do UIBlueprint=${ui.niche} esperado=${pack.key}`);
  }

  const status = errors.length ? "BLOCK_DELIVERY" : "APPROVED";
  const errorCode = errors[0]?.split(":")[0] ?? null;
  const score = Math.max(0, 100 - errors.length * 10);
  return { status, errorCode, criticalErrors: errors, score };
}
