/**
 * ARCHITECTURE DECISION ENGINE
 * ----------------------------------------------------------------------------
 * Etapa OBRIGATÓRIA que roda ANTES de qualquer página ser composta.
 *
 * Nenhum projeto usa "o layout padrão": cada projeto recebe uma ARQUITETURA
 * VISUAL completa (linguagem de design, hierarquia, ritmo de espaçamento,
 * tipografia, navegação, estilo de cards/forms/tabelas/gráficos, estratégia de
 * conversão, organização de dashboard e registro de animação).
 *
 * A escolha combina AFINIDADE COM O NICHO (score semântico) + DIVERSIDADE
 * DETERMINÍSTICA por seed: dois projetos do mesmo nicho normalmente caem em
 * arquiteturas diferentes, mas o mesmo projeto sempre reconstrói igual.
 */

export type ArchNarrative = readonly (
  | "benefits" | "features" | "how-it-works" | "testimonials" | "pricing" | "faq"
  | "metrics" | "integrations" | "timeline" | "cta"
)[];

export type Architecture = {
  id: string;
  label: string;
  /** Termos de afinidade com o nicho/posicionamento. */
  affinity: RegExp;
  /** Peso base — evita que arquiteturas genéricas dominem. */
  weight: number;

  // ── Linguagem de design ───────────────────────────────────────────────────
  designLanguage: "editorial" | "minimal" | "enterprise" | "workspace" | "clean"
    | "luxury" | "clinical" | "commerce" | "industrial" | "expressive";
  /** Ritmo de espaçamento vertical entre seções. */
  rhythm: "airy" | "balanced" | "compact" | "dense";
  /** Escala tipográfica dominante. */
  typeScale: "display" | "editorial" | "utility" | "condensed";
  radius: "none" | "sm" | "md" | "lg" | "pill";
  /** Registro de animação. */
  motion: "none" | "subtle" | "smooth" | "kinetic";
  /** Grid dominante das seções de conteúdo. */
  grid: "single" | "split" | "asymmetric" | "bento" | "cards-3" | "cards-4" | "masonry";

  // ── Componentes ───────────────────────────────────────────────────────────
  hero: "editorial" | "split" | "centered" | "product-shot" | "stat-band" | "immersive";
  nav: "top-minimal" | "top-mega" | "sidebar" | "rail" | "floating-pill" | "split-header";
  header: "transparent" | "solid" | "bordered" | "elevated";
  footer: "minimal" | "sitemap" | "editorial" | "cta-band";
  card: "flat" | "outline" | "elevated" | "glass" | "brutal" | "borderless";
  form: "stacked" | "floating-label" | "inline" | "wizard";
  table: "clean" | "zebra" | "bordered" | "data-dense" | "cardified";
  chart: "line-first" | "area-first" | "bar-first" | "donut-first" | "sparkline";

  // ── Estratégia ────────────────────────────────────────────────────────────
  conversion: "trust" | "urgency" | "proof" | "product-led" | "consultative" | "premium";
  /** Ordem narrativa preferida da landing (subconjunto é aplicado por seed). */
  narrative: ArchNarrative;
  /** Seções que esta arquitetura nunca usa. */
  omit?: readonly string[];
  /** Organização do dashboard. */
  dashboard: {
    kpi: "top" | "sidebar" | "inline" | "hidden";
    lead: "chart" | "table" | "board" | "calendar" | "feed" | "cards";
    density: "focused" | "standard" | "rich";
  };
};

export const ARCHITECTURES: readonly Architecture[] = [
  {
    id: "editorial-premium", label: "Editorial Premium",
    affinity: /revista|conte[úu]do|blog|m[íi]dia|editor|not[íi]cia|publica|curso|autor/, weight: 1,
    designLanguage: "editorial", rhythm: "airy", typeScale: "editorial", radius: "none", motion: "smooth", grid: "asymmetric",
    hero: "editorial", nav: "top-minimal", header: "transparent", footer: "editorial", card: "borderless",
    form: "floating-label", table: "clean", chart: "line-first", conversion: "proof",
    narrative: ["benefits", "testimonials", "features", "metrics", "pricing", "faq"],
    dashboard: { kpi: "inline", lead: "feed", density: "focused" },
  },
  {
    id: "apple-minimal", label: "Apple Minimal",
    affinity: /design|produto|hardware|premium|minimal|studio|arquitetura|fotograf/, weight: 1,
    designLanguage: "minimal", rhythm: "airy", typeScale: "display", radius: "lg", motion: "smooth", grid: "single",
    hero: "centered", nav: "floating-pill", header: "transparent", footer: "minimal", card: "borderless",
    form: "stacked", table: "clean", chart: "area-first", conversion: "premium",
    narrative: ["features", "benefits", "testimonials", "pricing"],
    omit: ["faq"],
    dashboard: { kpi: "top", lead: "chart", density: "focused" },
  },
  {
    id: "stripe-enterprise", label: "Stripe Enterprise",
    affinity: /pagamento|financ|fintech|banc|cobran|checkout|api|infra/, weight: 1.1,
    designLanguage: "enterprise", rhythm: "balanced", typeScale: "utility", radius: "md", motion: "subtle", grid: "split",
    hero: "split", nav: "top-mega", header: "solid", footer: "sitemap", card: "elevated",
    form: "floating-label", table: "data-dense", chart: "area-first", conversion: "product-led",
    narrative: ["features", "integrations", "metrics", "how-it-works", "testimonials", "pricing", "faq"],
    dashboard: { kpi: "top", lead: "chart", density: "rich" },
  },
  {
    id: "linear-workspace", label: "Linear Workspace",
    affinity: /projeto|tarefa|time|produtiv|issue|sprint|dev|engenharia|software/, weight: 1,
    designLanguage: "workspace", rhythm: "compact", typeScale: "utility", radius: "md", motion: "kinetic", grid: "bento",
    hero: "product-shot", nav: "rail", header: "bordered", footer: "minimal", card: "outline",
    form: "inline", table: "data-dense", chart: "line-first", conversion: "product-led",
    narrative: ["features", "how-it-works", "integrations", "benefits", "pricing"],
    omit: ["testimonials"],
    dashboard: { kpi: "sidebar", lead: "board", density: "rich" },
  },
  {
    id: "notion-clean", label: "Notion Clean",
    affinity: /document|wiki|conhecimento|nota|organiza|colabora|base de dados/, weight: 0.9,
    designLanguage: "clean", rhythm: "balanced", typeScale: "editorial", radius: "sm", motion: "subtle", grid: "single",
    hero: "centered", nav: "sidebar", header: "bordered", footer: "sitemap", card: "flat",
    form: "stacked", table: "clean", chart: "bar-first", conversion: "trust",
    narrative: ["benefits", "features", "how-it-works", "testimonials", "faq", "pricing"],
    dashboard: { kpi: "inline", lead: "table", density: "standard" },
  },
  {
    id: "dashboard-first", label: "Dashboard First",
    affinity: /analytics|bi\b|indicador|monitor|opera|dados|telemetria|controle/, weight: 1,
    designLanguage: "workspace", rhythm: "compact", typeScale: "utility", radius: "sm", motion: "subtle", grid: "bento",
    hero: "stat-band", nav: "sidebar", header: "solid", footer: "minimal", card: "outline",
    form: "inline", table: "data-dense", chart: "line-first", conversion: "product-led",
    narrative: ["metrics", "features", "integrations", "benefits", "pricing"],
    omit: ["cards"],
    dashboard: { kpi: "top", lead: "chart", density: "rich" },
  },
  {
    id: "conversion-first", label: "Conversion First",
    affinity: /infoproduto|lan[çc]amento|vendas|funil|marketing|afiliad|convers/, weight: 0.9,
    designLanguage: "expressive", rhythm: "compact", typeScale: "display", radius: "pill", motion: "kinetic", grid: "cards-3",
    hero: "immersive", nav: "top-minimal", header: "transparent", footer: "cta-band", card: "elevated",
    form: "stacked", table: "cardified", chart: "bar-first", conversion: "urgency",
    narrative: ["benefits", "testimonials", "cta", "features", "pricing", "faq"],
    dashboard: { kpi: "top", lead: "cards", density: "focused" },
  },
  {
    id: "luxury", label: "Luxury",
    affinity: /luxo|joia|alta.?costura|boutique|premium|iate|imobili[áa]ria de alto|spa/, weight: 0.9,
    designLanguage: "luxury", rhythm: "airy", typeScale: "editorial", radius: "none", motion: "smooth", grid: "asymmetric",
    hero: "immersive", nav: "top-minimal", header: "transparent", footer: "editorial", card: "borderless",
    form: "floating-label", table: "clean", chart: "donut-first", conversion: "premium",
    narrative: ["benefits", "testimonials", "features", "pricing"],
    omit: ["how-it-works", "faq"],
    dashboard: { kpi: "inline", lead: "cards", density: "focused" },
  },
  {
    id: "healthcare", label: "Healthcare",
    affinity: /cl[íi]nica|sa[úu]de|m[ée]dic|odonto|veterin|paciente|hospital|psicol|terapia|farm/, weight: 1.2,
    designLanguage: "clinical", rhythm: "balanced", typeScale: "utility", radius: "lg", motion: "subtle", grid: "split",
    hero: "split", nav: "top-minimal", header: "solid", footer: "sitemap", card: "flat",
    form: "wizard", table: "zebra", chart: "area-first", conversion: "trust",
    narrative: ["benefits", "how-it-works", "timeline", "testimonials", "faq", "pricing"],
    dashboard: { kpi: "top", lead: "calendar", density: "standard" },
  },
  {
    id: "marketplace", label: "Marketplace",
    affinity: /marketplace|classificad|vendedor|an[úu]ncio|loja|ecommerce|e-commerce|delivery/, weight: 1.1,
    designLanguage: "commerce", rhythm: "compact", typeScale: "utility", radius: "lg", motion: "smooth", grid: "cards-4",
    hero: "product-shot", nav: "top-mega", header: "elevated", footer: "sitemap", card: "elevated",
    form: "inline", table: "cardified", chart: "bar-first", conversion: "proof",
    narrative: ["features", "metrics", "testimonials", "how-it-works", "pricing"],
    dashboard: { kpi: "top", lead: "cards", density: "rich" },
  },
  {
    id: "crm-enterprise", label: "CRM Enterprise",
    affinity: /crm|lead|pipeline|comercial|vendas b2b|prospec|relacionamento/, weight: 1.1,
    designLanguage: "enterprise", rhythm: "compact", typeScale: "utility", radius: "sm", motion: "subtle", grid: "split",
    hero: "split", nav: "sidebar", header: "solid", footer: "sitemap", card: "outline",
    form: "inline", table: "data-dense", chart: "bar-first", conversion: "consultative",
    narrative: ["features", "metrics", "integrations", "testimonials", "how-it-works", "pricing", "faq"],
    dashboard: { kpi: "sidebar", lead: "board", density: "rich" },
  },
  {
    id: "finance-pro", label: "Finance Pro",
    affinity: /contab|fiscal|investiment|patrim|cr[ée]dito|seguro|tesouraria|erp financ/, weight: 1,
    designLanguage: "enterprise", rhythm: "dense", typeScale: "condensed", radius: "sm", motion: "none", grid: "bento",
    hero: "stat-band", nav: "rail", header: "bordered", footer: "sitemap", card: "flat",
    form: "stacked", table: "bordered", chart: "line-first", conversion: "trust",
    narrative: ["metrics", "features", "integrations", "faq", "testimonials", "pricing"],
    omit: ["cards"],
    dashboard: { kpi: "top", lead: "table", density: "rich" },
  },
  {
    id: "creative-studio", label: "Creative Studio",
    affinity: /criativ|design|audiovisual|produtora|m[úu]sica|arte|tatuag|fotograf/, weight: 0.9,
    designLanguage: "expressive", rhythm: "airy", typeScale: "display", radius: "none", motion: "kinetic", grid: "masonry",
    hero: "immersive", nav: "floating-pill", header: "transparent", footer: "editorial", card: "brutal",
    form: "floating-label", table: "cardified", chart: "donut-first", conversion: "proof",
    narrative: ["features", "testimonials", "benefits", "pricing"],
    omit: ["faq", "how-it-works"],
    dashboard: { kpi: "inline", lead: "cards", density: "focused" },
  },
  {
    id: "agency", label: "Agency",
    affinity: /ag[êe]ncia|assessoria|consultoria de marketing|social media|tr[áa]fego/, weight: 0.9,
    designLanguage: "expressive", rhythm: "balanced", typeScale: "display", radius: "lg", motion: "smooth", grid: "asymmetric",
    hero: "split", nav: "top-minimal", header: "transparent", footer: "cta-band", card: "glass",
    form: "stacked", table: "cardified", chart: "bar-first", conversion: "proof",
    narrative: ["testimonials", "benefits", "how-it-works", "metrics", "features", "pricing"],
    dashboard: { kpi: "top", lead: "board", density: "standard" },
  },
  {
    id: "modern-corporate", label: "Modern Corporate",
    affinity: /corporativ|ind[úu]stria de servi|jur[íi]dic|advocacia|rh\b|governan|compliance/, weight: 1,
    designLanguage: "enterprise", rhythm: "balanced", typeScale: "utility", radius: "md", motion: "subtle", grid: "cards-3",
    hero: "split", nav: "top-mega", header: "solid", footer: "sitemap", card: "flat",
    form: "stacked", table: "bordered", chart: "bar-first", conversion: "consultative",
    narrative: ["benefits", "features", "timeline", "testimonials", "faq", "pricing"],
    dashboard: { kpi: "top", lead: "table", density: "standard" },
  },
  {
    id: "startup-saas", label: "Startup SaaS",
    affinity: /saas|startup|assinatura|plataforma|app\b|micro.?saas/, weight: 0.8,
    designLanguage: "clean", rhythm: "balanced", typeScale: "display", radius: "lg", motion: "smooth", grid: "cards-3",
    hero: "product-shot", nav: "floating-pill", header: "transparent", footer: "minimal", card: "glass",
    form: "stacked", table: "clean", chart: "area-first", conversion: "product-led",
    narrative: ["features", "benefits", "how-it-works", "testimonials", "pricing", "faq"],
    dashboard: { kpi: "top", lead: "chart", density: "standard" },
  },
  {
    id: "ai-native", label: "AI Native",
    affinity: /\bia\b|intelig[êe]ncia artificial|llm|agente|automa[çc][ãa]o|copilot|dados|modelo/, weight: 1.1,
    designLanguage: "workspace", rhythm: "compact", typeScale: "utility", radius: "md", motion: "kinetic", grid: "bento",
    hero: "immersive", nav: "rail", header: "transparent", footer: "minimal", card: "glass",
    form: "inline", table: "data-dense", chart: "sparkline", conversion: "product-led",
    narrative: ["features", "integrations", "metrics", "how-it-works", "pricing"],
    omit: ["cards"],
    dashboard: { kpi: "inline", lead: "feed", density: "rich" },
  },
  {
    id: "industrial", label: "Industrial",
    affinity: /ind[úu]stria|f[áa]brica|manufatur|log[íi]stic|transport|frota|constru|obra|agro/, weight: 1.1,
    designLanguage: "industrial", rhythm: "dense", typeScale: "condensed", radius: "none", motion: "none", grid: "split",
    hero: "stat-band", nav: "sidebar", header: "bordered", footer: "sitemap", card: "brutal",
    form: "stacked", table: "bordered", chart: "bar-first", conversion: "consultative",
    narrative: ["metrics", "features", "how-it-works", "timeline", "pricing", "faq"],
    omit: ["testimonials"],
    dashboard: { kpi: "top", lead: "table", density: "rich" },
  },
  {
    id: "education", label: "Education",
    affinity: /escola|educa|curso|aluno|professor|ensino|treinamento|universidade|idioma/, weight: 1.1,
    designLanguage: "clean", rhythm: "airy", typeScale: "editorial", radius: "lg", motion: "smooth", grid: "cards-3",
    hero: "split", nav: "top-minimal", header: "solid", footer: "sitemap", card: "elevated",
    form: "wizard", table: "zebra", chart: "donut-first", conversion: "trust",
    narrative: ["how-it-works", "benefits", "testimonials", "features", "faq", "pricing"],
    dashboard: { kpi: "inline", lead: "calendar", density: "standard" },
  },
  {
    id: "hospitality", label: "Hospitality",
    affinity: /restaurante|hotel|pousada|bar\b|caf[ée]|turismo|evento|buffet|barbearia|sal[ãa]o|est[ée]tica|academia|pet shop/, weight: 1.2,
    designLanguage: "expressive", rhythm: "airy", typeScale: "display", radius: "pill", motion: "smooth", grid: "masonry",
    hero: "immersive", nav: "top-minimal", header: "transparent", footer: "cta-band", card: "elevated",
    form: "stacked", table: "cardified", chart: "donut-first", conversion: "urgency",
    narrative: ["benefits", "testimonials", "how-it-works", "pricing", "faq"],
    dashboard: { kpi: "top", lead: "calendar", density: "standard" },
  },
];

export function h32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export type ArchitectureDecision = {
  arch: Architecture;
  score: number;
  /** Concorrentes considerados — usado em auditoria/telemetria. */
  candidates: string[];
  reason: string;
};

/**
 * Decide a arquitetura do projeto. NUNCA retorna um "default fixo":
 * na ausência de afinidade forte, sorteia deterministicamente entre TODAS as
 * arquiteturas (peso ajustado), garantindo distribuição ampla no catálogo.
 */
export function decideArchitecture(input: {
  niche?: string | null;
  label?: string | null;
  audience?: string | null;
  positioning?: string | null;
  entities?: string[];
  modules?: string[];
  seed?: string;
}): ArchitectureDecision {
  const vocab = [
    input.niche, input.label, input.audience, input.positioning,
    ...(input.entities ?? []), ...(input.modules ?? []),
  ].filter(Boolean).join(" ").toLowerCase();
  const seed = input.seed || vocab || "nexora";

  const scored = ARCHITECTURES.map((a) => {
    const affinity = a.affinity.test(vocab) ? 1 : 0;
    // Jitter determinístico por (arquitetura × projeto): impede que o mesmo
    // nicho sempre caia na mesma arquitetura.
    const jitter = (h32(`${seed}::${a.id}`) % 1000) / 1000;
    return { a, score: affinity * 1.05 * a.weight + jitter * 1.25 };
  }).sort((x, y) => y.score - x.score);

  const top = scored[0];
  return {
    arch: top.a,
    score: Number(top.score.toFixed(3)),
    candidates: scored.slice(0, 4).map((s) => s.a.id),
    reason: top.a.affinity.test(vocab)
      ? `afinidade semântica com o nicho (${top.a.label})`
      : `distribuição determinística do catálogo (${top.a.label})`,
  };
}

/**
 * PERSONALIZAÇÃO POR PROJETO — a arquitetura escolhida é apenas o PONTO DE
 * PARTIDA. Cada projeto recebe mutações determinísticas em parte dos slots
 * visuais (raio, motion, grid, header, card, form, table, chart, footer,
 * nav, hero, ritmo). Sem isto, dois projetos que caem na mesma arquitetura
 * ficam com o MESMO vetor visual — a assinatura técnica de "template".
 */
const SLOT_POOLS = {
  radius: ["none", "sm", "md", "lg", "pill"],
  motion: ["none", "subtle", "smooth", "kinetic"],
  grid: ["single", "split", "asymmetric", "bento", "cards-3", "cards-4", "masonry"],
  header: ["transparent", "solid", "bordered", "elevated"],
  footer: ["minimal", "sitemap", "editorial", "cta-band"],
  card: ["flat", "outline", "elevated", "glass", "brutal", "borderless"],
  form: ["stacked", "floating-label", "inline", "wizard"],
  table: ["clean", "zebra", "bordered", "data-dense", "cardified"],
  chart: ["line-first", "area-first", "bar-first", "donut-first", "sparkline"],
  nav: ["top-minimal", "top-mega", "sidebar", "rail", "floating-pill", "split-header"],
  hero: ["editorial", "split", "centered", "product-shot", "stat-band", "immersive"],
  rhythm: ["airy", "balanced", "compact", "dense"],
  typeScale: ["display", "editorial", "utility", "condensed"],
} as const;

export function personalizeArchitecture(arch: Architecture, seed: string): Architecture {
  const slots = Object.keys(SLOT_POOLS) as Array<keyof typeof SLOT_POOLS>;
  // 5 a 8 slots mutados por projeto — preserva a coerência da arquitetura,
  // mas torna o vetor visual único.
  const count = 5 + (h32(`${seed}::slots`) % 4);
  const order = slots
    .map((s) => ({ s, r: h32(`${seed}::order::${s}`) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, count)
    .map((x) => x.s);
  
  const next = { ...arch, id: `${arch.id}` } as Record<string, unknown>;
  for (const slot of order) {
    const pool = SLOT_POOLS[slot] as readonly string[];
    next[slot] = pool[h32(`${seed}::slot::${slot}`) % pool.length];
  }

  // V9: High-End Editorial Consistency
  if (arch.designLanguage === "editorial" || arch.typeScale === "editorial") {
    next.rhythm = "airy";
    next.grid = h32(seed) % 2 === 0 ? "asymmetric" : "masonry";
  }

  // Ordem narrativa também é reembaralhada por projeto (mantendo os papéis).
  const narrative = [...arch.narrative]
    .map((k) => ({ k, r: h32(`${seed}::narr::${k}`) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.k);
  next.narrative = narrative as unknown as ArchNarrative;
  return next as unknown as Architecture;
}




/** Tokens serializáveis anexados às seções para o renderizador consumir. */
export function architectureTokens(a: Architecture) {
  return {
    id: a.id,
    language: a.designLanguage,
    rhythm: a.rhythm,
    typeScale: a.typeScale,
    radius: a.radius,
    motion: a.motion,
    grid: a.grid,
    hero: a.hero,
    nav: a.nav,
    header: a.header,
    footer: a.footer,
    card: a.card,
    form: a.form,
    table: a.table,
    chart: a.chart,
    conversion: a.conversion,
  } as const;
}

/**
 * MAPA DE COMPONENTES POR ARQUITETURA — arquiteturas diferentes materializam
 * o MESMO papel narrativo com COMPONENTES diferentes (ex.: prova social vira
 * `reviews` no comércio e `testimonials` no editorial; preço vira `plans`,
 * `pricing` ou `subscriptions`). É isto que impede que dois projetos pareçam
 * a mesma página com textos trocados.
 */
const ROLE_OPTIONS: Record<string, readonly string[]> = {
  hero: ["hero", "banner"],
  "hero-commerce": ["store-home", "marketplace-home", "banner", "hero"],
  benefits: ["benefits", "cards", "features"],
  features: ["features", "cards", "product-grid", "tabs"],
  "how-it-works": ["how-it-works", "steps", "process", "wizard"],
  testimonials: ["testimonials", "reviews"],
  pricing: ["pricing", "plans", "subscriptions"],
  faq: ["faq"],
  metrics: ["metrics", "stats", "kpis"],
  gallery: ["media", "category-grid", "product-grid"],
  integrations: ["integrations", "api", "settings"],
  timeline: ["timeline", "stepper"],
  cta: ["cta", "cta-final"],
  footer: ["footer"],
  // Dashboard
  kpi: ["kpi-grid", "kpis", "stats", "metrics"],
  table: ["table", "advanced-table", "list"],
  feed: ["activity-feed", "notifications", "logs", "audit"],
};

const CHART_BY_STYLE: Record<Architecture["chart"], readonly string[]> = {
  "line-first": ["chart-line", "chart-column"],
  "area-first": ["chart-area", "chart-bar"],
  "bar-first": ["chart-bar", "chart-column"],
  "donut-first": ["chart-donut", "chart-pie"],
  sparkline: ["chart-area", "chart-hist"],
};

/** Componente concreto que ESTA arquitetura usa para um papel narrativo. */
export function roleKind(arch: Architecture, role: string, index = 0, seed = ""): string {
  // Vitrine só faz sentido em arquiteturas de comércio.
  const key = role === "hero" && arch.designLanguage === "commerce" ? "hero-commerce" : role;
  const opts = ROLE_OPTIONS[key];
  if (!opts?.length) return role;
  const i = (h32(`${arch.id}::${seed}::${role}::${index}`) >>> 0) % opts.length;
  return opts[i];
}

/** Remapeia um kind já composto para o vocabulário visual da arquitetura. */
export function architectureKind(arch: Architecture, kind: string, index = 0, seed = ""): string {
  if (/^chart-/.test(kind)) {
    const opts = CHART_BY_STYLE[arch.chart];
    return opts[(h32(`${arch.id}::${seed}::${kind}::${index}`) >>> 0) % opts.length];
  }
  const role =
    /^(kpi-grid|kpis|kpi|stats)$/.test(kind) ? "kpi" :
    /^(table|advanced-table|list)$/.test(kind) ? "table" :
    /^(activity-feed|notifications|logs|audit)$/.test(kind) ? "feed" :
    ROLE_OPTIONS[kind] ? kind : null;
  return role ? roleKind(arch, role, index, seed) : kind;
}

// ══════════════════════════════════════════════════════════════════════════
// CATÁLOGO CRIATIVO OFICIAL (P1/P4)
// Único lugar da Nexora autorizado a declarar cores e tipografias concretas.
// Qualquer motor (frontend, creative brain, composer) DEVE consumir daqui —
// nunca declarar hex/typeface localmente.
// ══════════════════════════════════════════════════════════════════════════

/** Nomes de paleta (identidade cromática) — espaço amplo de variação. */
export const PALETTE_NAMES = [
  "azul-profundo", "verde-clinico", "grafite-ambar", "indigo-neutro",
  "terracota-areia", "petroleo-menta", "roxo-tecnologico", "preto-ouro",
  "azul-gelo", "verde-floresta", "vinho-nobre", "cobre-fosco",
  "cinza-oceano", "amarelo-solar", "coral-suave", "lavanda-tecnica",
  "oliva-industrial", "safira-noturna", "bronze-editorial", "turquesa-clinico",
  "carvao-neon", "areia-quente", "marinho-classico", "menta-fresca",
] as const;

/** Cores primárias base — pareadas por índice ao catálogo de paletas. */
export const PRIMARY_COLORS = [
  "#1D4ED8", "#0F766E", "#B45309", "#4F46E5",
  "#C2410C", "#0D9488", "#7C3AED", "#A16207",
  "#0EA5E9", "#15803D", "#9F1239", "#B45309",
  "#155E75", "#CA8A04", "#F97316", "#8B5CF6",
  "#4D7C0F", "#1E40AF", "#92400E", "#0891B2",
  "#DB2777", "#D97706", "#1E3A8A", "#059669",
] as const;

/** Pares tipográficos autorizados (display + corpo). */
export const TYPE_PAIRS = [
  "Sora + Inter", "Manrope + IBM Plex Sans", "Fraunces + Figtree",
  "Space Grotesk + DM Sans", "Epilogue + Karla", "Archivo + Lora",
  "Outfit + Source Sans 3", "Bricolage Grotesque + Public Sans",
  "Playfair Display + Work Sans", "Chivo + Nunito Sans",
  "Syne + Rubik", "Bebas Neue + Barlow",
  "Cabinet Grotesk + Satoshi", "Instrument Serif + Geist",
  "Unbounded + Onest", "Clash Display + General Sans",
  "Newsreader + Mulish", "Antonio + Assistant",
] as const;

/** Famílias de nomenclatura de componentes — diversifica o design system. */
export const COMPONENT_FAMILIES = [
  { button: "PrimaryButton", input: "SmartInput", modal: "AccessibleModal", badge: "StatusBadge", alert: "ContextAlert", table: "SmartTable", card: "SmartCard" },
  { button: "ActionButton", input: "FieldInput", modal: "OverlayDialog", badge: "StateChip", alert: "InlineNotice", table: "DataGrid", card: "PanelCard" },
  { button: "CtaButton", input: "FormControl", modal: "SheetDialog", badge: "TagPill", alert: "BannerAlert", table: "RecordTable", card: "SurfaceCard" },
  { button: "SolidButton", input: "TextField", modal: "ModalSheet", badge: "LabelBadge", alert: "CalloutBox", table: "ListTable", card: "TileCard" },
  { button: "PillButton", input: "FloatingField", modal: "DrawerDialog", badge: "SoftBadge", alert: "ToastNotice", table: "CompactGrid", card: "GlassCard" },
  { button: "BlockButton", input: "StackedField", modal: "FullscreenModal", badge: "OutlineTag", alert: "StripAlert", table: "MatrixTable", card: "BorderCard" },
] as const;

/** Conjuntos de ícones autorizados. */
export const ICON_SETS = ["lucide", "phosphor", "tabler", "remix", "feather"] as const;

/** Seleção determinística dentro de um catálogo oficial. */
export function pickCreative<T>(pool: readonly T[], seed: string): T {
  return pool[h32(seed) % pool.length];
}

/**
 * Paleta concreta do projeto — derivada da arquitetura + seed, nunca de um
 * mapa fixo por nicho (isso era a origem da convergência visual).
 */
export function creativePalette(seed: string, arch?: Architecture) {
  const i = h32(`${seed}::palette`) % PALETTE_NAMES.length;
  const dark = arch
    ? arch.designLanguage === "luxury" || arch.designLanguage === "industrial" || arch.card === "brutal"
    : h32(`${seed}::surface`) % 3 === 0;
  return {
    name: PALETTE_NAMES[i],
    primary: PRIMARY_COLORS[i],
    secondary: PRIMARY_COLORS[(i + 7) % PRIMARY_COLORS.length],
    accent: PRIMARY_COLORS[(i + 13) % PRIMARY_COLORS.length],
    bg: dark ? "#0A0C12" : "#FFFFFF",
    fg: dark ? "#EEF2F8" : "#0F172A",
    success: "#16A34A",
    warning: "#F59E0B",
    danger: "#DC2626",
    dark,
  };
}

/** Par tipográfico do projeto. */
export function creativeTypography(seed: string, arch?: Architecture) {
  const pair = pickCreative(TYPE_PAIRS, `${seed}::type::${arch?.typeScale ?? ""}`);
  const [display, body] = pair.split("+").map((x) => x.trim());
  return { pair, display, body, mono: pickCreative(["JetBrains Mono", "IBM Plex Mono", "Geist Mono", "Fira Code"], `${seed}::mono`) };
}
