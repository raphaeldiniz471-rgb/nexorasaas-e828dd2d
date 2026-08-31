/**
 * NEXORA — RENDERER DIFFERENTIATION ENGINE V2 (contrato puro, client-safe).
 *
 * REGRA ABSOLUTA:
 *   "Se a arquitetura criou dois tipos semanticamente diferentes de seção,
 *    o renderer NÃO pode transformá-los silenciosamente no mesmo componente."
 *
 * Autoridade: Architecture Director → pageBlueprint → section blueprint → kind
 * → renderer dedicado. Esta camada apenas RESOLVE o renderer; nunca reescreve
 * arquitetura, nunca infere kind, nunca cai em Hero.
 */

/** Metadados arquiteturais que o Director anexa à seção. */
export type SectionBlueprintMeta = {
  purpose: string;
  reason: string;
  sourceSignals: string[];
  conversionRole: string;
  contentRequirements: string[];
  /** true quando a seção veio do Architecture Director (blueprint novo). */
  hasBlueprint: boolean;
};

const EMPTY_META: SectionBlueprintMeta = {
  purpose: "",
  reason: "",
  sourceSignals: [],
  conversionRole: "",
  contentRequirements: [],
  hasBlueprint: false,
};

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];

/**
 * Lê os metadados do blueprint SEM descartá-los. Aceita tanto o formato plano
 * (`props.purpose`) quanto aninhado (`props.blueprint.purpose`).
 */
export function readSectionBlueprintMeta(section: {
  props?: Record<string, unknown> | undefined;
}): SectionBlueprintMeta {
  const props = section?.props ?? {};
  const nested = (props["blueprint"] ?? props["sectionBlueprint"]) as Record<string, unknown> | undefined;
  const src: Record<string, unknown> = { ...(nested ?? {}), ...props };

  const meta: SectionBlueprintMeta = {
    purpose: str(src["purpose"]),
    reason: str(src["reason"]),
    sourceSignals: list(src["sourceSignals"]),
    conversionRole: str(src["conversionRole"]).toLowerCase(),
    contentRequirements: list(src["contentRequirements"]),
    hasBlueprint: false,
  };
  meta.hasBlueprint = Boolean(
    meta.purpose || meta.reason || meta.conversionRole || meta.sourceSignals.length || meta.contentRequirements.length,
  );
  return meta.hasBlueprint ? meta : { ...EMPTY_META };
}

/* ============================================================
 * MAPA OFICIAL kind → renderer dedicado
 * ============================================================ */
export const RENDERER_MAP: Readonly<Record<string, string>> = Object.freeze({
  // Marketing / narrativa — cada kind tem componente próprio (fim do HeroBlock universal)
  hero: "HeroRenderer",
  banner: "BannerRenderer",
  benefits: "BenefitsRenderer",
  features: "FeaturesRenderer",
  testimonials: "TestimonialsRenderer",
  reviews: "CardsBlock",
  faq: "FAQRenderer",
  cta: "CTARenderer",
  "cta-final": "CTARenderer",
  footer: "FooterRenderer",
  search: "SearchRenderer",
  "store-home": "CommerceHomeRenderer",
  "marketplace-home": "CommerceHomeRenderer",
  plans: "PlansRenderer",
  "how-it-works": "StepsRenderer",
  steps: "StepsRenderer",
  process: "StepsRenderer",
  wizard: "StepsRenderer",
  stepper: "StepsRenderer",
  "contextual-intro": "BannerRenderer",
  statement: "BannerRenderer",
  value: "BenefitsRenderer",
  offer: "PlansRenderer",
  conversion: "CTARenderer",
  // Sistema / dados
  "page-header": "PageHeader",
  pagination: "NoopRenderer",
  "auth-split": "AuthScreen",
  filters: "FiltersBlock",
  "activity-feed": "ActivityFeed",
  notifications: "ActivityFeed",
  logs: "ActivityFeed",
  audit: "ActivityFeed",
  kanban: "KanbanBoard",
  "crm-pipeline": "KanbanBoard",
  calendar: "CalendarView",
  agenda: "CalendarView",
  timeline: "Timeline",
  gallery: "Gallery",
  media: "Gallery",
  files: "Gallery",
  form: "FormBlock",
  detail: "DetailBlock",
  profile: "DetailBlock",
  cards: "CardsBlock",
  "product-grid": "CardsBlock",
  "category-grid": "CardsBlock",
  sellers: "CardsBlock",
  "customer-area": "CardsBlock",
  "settings-form": "SettingsBlock",
  settings: "SettingsBlock",
  api: "SettingsBlock",
  integrations: "SettingsBlock",
  tabs: "TabsBlock",
  map: "MapPlaceholder",
  heatmap: "MapPlaceholder",
  chat: "ChatBlock",
  comments: "ChatBlock",
  "advanced-table": "TableBlock",
});

const KPI_RE = /^kpi|^(stats|metrics)$/;
const CHART_RE = /^chart-/;
const TABLE_RE =
  /^(table|advanced-table|list|orders|products|customers|employees|inventory|contracts|finance|billing|pricing|subscriptions|funnels|automation|reports|analytics|marketplace|cart|checkout|dashboard)$/;

export type RendererResolution = {
  kind: string;
  component: string;
  /** dedicado = existe componente próprio para a semântica deste kind */
  dedicated: boolean;
  /** estado explícito quando não há renderer */
  unsupported: boolean;
  /** caminho legado (sem blueprint do Director) */
  legacy: boolean;
};

/**
 * Resolve o renderer de um kind. NUNCA devolve Hero para kind desconhecido.
 */
export function resolveRenderer(
  kindRaw: string,
  opts: { hasEntity?: boolean; hasBlueprint?: boolean } = {},
): RendererResolution {
  const kind = String(kindRaw ?? "").toLowerCase().trim();
  const legacy = !opts.hasBlueprint;
  const base = { kind, legacy };

  if (!kind) return { ...base, component: "UnsupportedKind", dedicated: false, unsupported: true };

  if (KPI_RE.test(kind)) return { ...base, component: "KpiGrid", dedicated: true, unsupported: false };
  if (CHART_RE.test(kind)) return { ...base, component: "ChartRenderer", dedicated: true, unsupported: false };

  const mapped = RENDERER_MAP[kind];
  if (mapped) {
    // pricing com entidade ligada é tabela de dados; sem entidade é oferta.
    return { ...base, component: mapped, dedicated: true, unsupported: false };
  }

  if (kind === "pricing")
    return { ...base, component: opts.hasEntity ? "TableBlock" : "PlansRenderer", dedicated: true, unsupported: false };

  if (TABLE_RE.test(kind) || opts.hasEntity)
    return { ...base, component: "TableBlock", dedicated: true, unsupported: false };

  return { ...base, component: "UnsupportedKind", dedicated: false, unsupported: true };
}

/** Kinds que NUNCA podem ser resolvidos para o mesmo componente de Hero. */
export const HERO_COMPONENT = "HeroRenderer";

/* ============================================================
 * OBSERVABILIDADE
 * ============================================================ */
export type RenderEvent = {
  kind: string;
  component: string;
  fallback: boolean;
  unsupportedKind: boolean;
  legacyPath: boolean;
  at: number;
};

const EVENTS: RenderEvent[] = [];
const MAX_EVENTS = 500;

export function recordRenderEvent(res: RendererResolution): RenderEvent {
  const ev: RenderEvent = {
    kind: res.kind,
    component: res.component,
    fallback: res.unsupported,
    unsupportedKind: res.unsupported,
    legacyPath: res.legacy,
    at: Date.now(),
  };
  EVENTS.push(ev);
  if (EVENTS.length > MAX_EVENTS) EVENTS.splice(0, EVENTS.length - MAX_EVENTS);
  if (res.unsupported && typeof console !== "undefined") {
    console.error(
      `[renderer.unsupportedKind] kind "${res.kind || "(vazio)"}" não possui renderer dedicado. ` +
        `O renderer não converte kind desconhecido em Hero.`,
    );
  }
  return ev;
}

export function rendererTelemetry(): {
  total: number;
  byKind: Record<string, number>;
  byComponent: Record<string, number>;
  fallback: number;
  unsupportedKinds: string[];
  legacyPath: number;
} {
  const byKind: Record<string, number> = {};
  const byComponent: Record<string, number> = {};
  const unsupported = new Set<string>();
  let fallback = 0;
  let legacyPath = 0;
  for (const e of EVENTS) {
    byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
    byComponent[e.component] = (byComponent[e.component] ?? 0) + 1;
    if (e.fallback) fallback++;
    if (e.unsupportedKind) unsupported.add(e.kind);
    if (e.legacyPath) legacyPath++;
  }
  return { total: EVENTS.length, byKind, byComponent, fallback, unsupportedKinds: [...unsupported], legacyPath };
}

export function resetRendererTelemetry(): void {
  EVENTS.length = 0;
}

/* ============================================================
 * VARIAÇÃO GUIADA POR INTENÇÃO (não aleatória)
 * ============================================================ */
export type LayoutVariant = string;

/**
 * Deriva a variante de layout a partir de conversionRole + volume de conteúdo.
 * Determinístico: mesma intenção → mesma variante; intenções diferentes →
 * composições diferentes.
 */
export function variantFor(kind: string, meta: SectionBlueprintMeta, contentCount = 0): LayoutVariant {
  const role = meta.conversionRole;
  switch (kind) {
    case "faq":
      if (role === "education") return "grouped";
      if (contentCount > 8) return "split";
      if (role === "primary") return "editorial";
      return "accordion";
    case "plans":
    case "pricing":
      if (role === "comparison") return "comparison";
      if (contentCount <= 1) return "single-offer";
      if (role === "primary") return "tiered";
      return "cards";
    case "gallery":
      if (role === "proof") return "featured-grid";
      if (contentCount > 8) return "masonry";
      if (role === "primary") return "horizontal-showcase";
      return "grid";
    case "testimonials":
      if (contentCount <= 2) return "spotlight";
      return role === "proof" ? "evidence-grid" : "grid";
    case "hero":
      if (role === "booking") return "booking-first";
      if (role === "education") return "statement";
      return "standard";
    case "cta":
    case "cta-final":
      if (role === "booking") return "scheduling";
      if (role === "none" || role === "supporting") return "quiet";
      return "conversion";
    default:
      return role || "standard";
  }
}
