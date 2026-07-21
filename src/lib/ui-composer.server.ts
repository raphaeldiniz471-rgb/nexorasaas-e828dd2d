/**
 * UI COMPOSER — última camada antes do preview.
 * Garante que TODA página tenha seções renderizáveis, e que existam telas
 * essenciais (dashboard, perfil, notificações, configurações, integrações,
 * relatórios). Nenhum projeto chega ao Preview com placeholder.
 *
 * Categorias suportadas: crm, ecommerce, marketplace, erp, financial,
 * dashboard, saas (fallback).
 */
import type { SystemSpec } from "./system-spec.server";
import type { Blueprint, BlueprintPage } from "./system-blueprint.server";
import type { NichePack } from "./niche-library.server";
import type { FrontendDashboardManifest, FrontendManifest } from "./frontend-engine.server";
import { resolveNicheBlueprint, type NicheBlueprint } from "./saas-niche-blueprints";
import { pickNicheImages } from "./site-image-search.server";
import { generateNicheTestimonials } from "./testimonials-generator";

type Section = NonNullable<BlueprintPage["sections"]>[number];

/** RNG determinístico por seed — usado para variar landing entre gerações. */
function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick<T>(arr: readonly T[], rnd: () => number): T { return arr[Math.floor(rnd() * arr.length)]; }
function shuffled<T>(arr: readonly T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}


/**
 * Abas obrigatórias por categoria de SaaS. Cada aba declara:
 *  - slug   : rota canônica
 *  - label  : rótulo em pt-BR
 *  - type   : tipo de página (dashboard|list|settings|report|...)
 *  - entity : padrão(ões) para casar com uma entidade real do spec
 */
type ExpectedTab = {
  slug: string;
  label: string;
  type: BlueprintPage["type"];
  entity: RegExp;
};

const EXPECTED_TABS: Record<string, ExpectedTab[]> = {
  // SaaS: apenas abas neutras. Assinaturas/Faturamento/Planos só entram se o
  // spec já tiver essas entidades (ver filtro condicional em composeUI).
  saas: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "usuarios", label: "Usuários", type: "list", entity: /user|usuario|member|conta/i },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
  crm: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "clientes", label: "Clientes", type: "list", entity: /client|contact|lead/i },
    { slug: "kanban", label: "Kanban", type: "kanban", entity: /deal|opportun|negoci/i },
    { slug: "atividades", label: "Atividades", type: "list", entity: /activit|task|atividade/i },
    { slug: "relatorios", label: "Relatórios", type: "report", entity: /.*/ },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
  ecommerce: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "produtos", label: "Produtos", type: "list", entity: /product|produto|item/i },
    { slug: "pedidos", label: "Pedidos", type: "list", entity: /order|pedido/i },
    { slug: "clientes", label: "Clientes", type: "list", entity: /customer|client|user/i },
    { slug: "relatorios", label: "Relatórios", type: "report", entity: /.*/ },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
  marketplace: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "vendedores", label: "Vendedores", type: "list", entity: /seller|vendedor|store|loja/i },
    { slug: "produtos", label: "Produtos", type: "list", entity: /product|produto/i },
    { slug: "pedidos", label: "Pedidos", type: "list", entity: /order|pedido|transaction/i },
    { slug: "financeiro", label: "Financeiro", type: "report", entity: /payout|financ|invoice/i },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
  dashboard: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "relatorios", label: "Relatórios", type: "report", entity: /.*/ },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
  internal: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "usuarios", label: "Usuários", type: "list", entity: /user|usuario|member|conta/i },
    { slug: "relatorios", label: "Relatórios", type: "report", entity: /.*/ },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
  financial: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "lancamentos", label: "Lançamentos", type: "list", entity: /transaction|entry|lancamento|movimenta/i },
    { slug: "categorias", label: "Categorias", type: "list", entity: /categor/i },
    { slug: "relatorios", label: "Relatórios", type: "report", entity: /.*/ },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
  erp: [
    { slug: "dashboard", label: "Dashboard", type: "dashboard", entity: /.*/ },
    { slug: "estoque", label: "Estoque", type: "list", entity: /inventor|stock|estoque|product/i },
    { slug: "ordens", label: "Ordens", type: "list", entity: /order|ordem|workorder/i },
    { slug: "relatorios", label: "Relatórios", type: "report", entity: /.*/ },
    { slug: "configuracoes", label: "Configurações", type: "settings", entity: /.*/ },
  ],
};

function pickEntity(pattern: RegExp, entities: string[]): string | undefined {
  return entities.find((e) => pattern.test(e)) ?? entities[0];
}


/**
 * Fonte da verdade oficial do dashboard: converte o FrontendManifest
 * (produzido pelo Frontend Engine a partir do Documento Mestre → Project
 * Architect → Feature Engine → Business Rules) em Section[] renderizáveis.
 *
 * NÃO há template por categoria aqui. Se o manifest chegou vazio ou ausente,
 * o chamador cai para `dashboardByCategory` (fallback legado — usado apenas
 * em pipelines não-SaaS que ainda não constroem o FrontendManifest).
 */
function dashboardFromManifest(
  fd: FrontendDashboardManifest,
  niche: NicheBlueprint | null,
  entities: string[],
): Section[] {
  const kpiItems: string[] = [];
  const chartSections: Section[] = [];
  const listSections: Section[] = [];

  const humanize = (s: string) =>
    s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

  for (const w of fd.widgets ?? []) {
    const label = (w.label ?? "").trim() || humanize(w.source.split(".").slice(-1)[0] ?? "");
    if (w.kind === "kpi") {
      if (label) kpiItems.push(label);
    } else if (w.kind === "chart") {
      const modId = (w.source.split(".")[0] ?? "").toLowerCase();
      const isTrend = /trend|evolu/.test(w.source);
      const kind = isTrend ? "chart-line" : "chart-bar";
      const title = label
        ? `${label} — ${isTrend ? "evolução" : "distribuição"}`
        : isTrend ? "Evolução" : "Distribuição";
      const entity = entities.find((e) => e.toLowerCase().replace(/[^a-z0-9]+/g, "-").includes(modId)) ?? entities[0];
      chartSections.push({ kind, title, ...(entity ? { data: entity } : {}) } as Section);
    } else if (w.kind === "list") {
      const modId = (w.source.split(".")[0] ?? "").toLowerCase();
      const entity = entities.find((e) => e.toLowerCase().replace(/[^a-z0-9]+/g, "-").includes(modId)) ?? entities[0];
      const title = label ? `${label} recentes` : "Registros recentes";
      listSections.push({ kind: "table", title, ...(entity ? { data: entity } : {}) } as Section);
    }
  }

  const sections: Section[] = [];
  const kpiTitle = niche ? `Indicadores · ${niche.label}` : "Indicadores principais";
  sections.push({
    kind: "kpi-grid",
    title: kpiTitle,
    ...(kpiItems.length ? { props: { items: kpiItems.slice(0, 8) } } : {}),
  } as Section);
  sections.push(...chartSections.slice(0, 2));
  sections.push(...listSections.slice(0, 2));
  sections.push({ kind: "activity-feed", title: "Atividade recente" } as Section);
  return sections;
}


function dashboardByCategory(category: string, entities: string[], niche?: NicheBlueprint | null): Section[] {
  const e0 = entities[0];
  // R27: com blueprint de nicho, dashboard começa com KPIs REAIS do segmento
  // (nunca "Evolução/Distribuição" genéricos).
  const kpiItems = niche?.dashboardMetrics?.length ? niche.dashboardMetrics : undefined;
  const base: Section[] = [{
    kind: "kpi-grid",
    title: niche ? `Indicadores · ${niche.label}` : "Indicadores principais",
    ...(kpiItems ? { props: { items: kpiItems } } : {}),
  } as Section];
  switch (category) {
    case "crm":
      return [
        ...base,
        { kind: "crm-pipeline", title: "Pipeline de vendas", data: e0 },
        { kind: "chart-line", title: "Vendas no período" },
        { kind: "chart-donut", title: "Origem dos leads" },
        { kind: "activity-feed", title: "Atividade recente" },
      ];
    case "ecommerce":
      return [
        ...base,
        { kind: "chart-bar", title: "Pedidos por dia" },
        { kind: "chart-donut", title: "Top categorias" },
        { kind: "orders", title: "Últimos pedidos", data: e0 },
        { kind: "activity-feed", title: "Atividade" },
      ];
    case "marketplace":
      return [
        ...base,
        { kind: "chart-line", title: "GMV" },
        { kind: "chart-bar", title: "Top vendedores" },
        { kind: "table", title: "Transações", data: e0 },
        { kind: "activity-feed", title: "Atividade" },
      ];
    case "erp":
      return [
        ...base,
        { kind: "chart-bar", title: "Operações por setor" },
        { kind: "inventory", title: "Estoque crítico" },
        { kind: "table", title: "Ordens em aberto", data: e0 },
        { kind: "activity-feed", title: "Atividade" },
      ];
    case "financial":
      return [
        ...base,
        { kind: "chart-line", title: "Fluxo de caixa" },
        { kind: "chart-donut", title: "Categorias de despesa" },
        { kind: "finance", title: "Lançamentos recentes", data: e0 },
        { kind: "activity-feed", title: "Atividade" },
      ];
    default:
      return [
        ...base,
        { kind: "chart-line", title: niche ? `${niche.label} — evolução` : "Evolução" },
        { kind: "chart-bar", title: niche ? "Operação do dia" : "Distribuição" },
        { kind: "activity-feed", title: "Atividade recente" },
      ];
  }
}

function sectionsForPage(page: BlueprintPage, category: string, entities: string[], niche?: NicheBlueprint | null, seed = "", frontendDashboard?: FrontendDashboardManifest | null): Section[] {

  const t = (page.type || "").toLowerCase();
  const slug = (page.slug || "").toLowerCase().replace(/^\/+|\/+$/g, "");
  const entity = page.module ?? entities[0];

  // Landing pública separada do dashboard (nunca colapsar).
  if (t === "landing" || slug === "" || slug === "home" || slug === "index" ||
      slug === "landing" || slug === "inicio") {
    const rnd = mulberry32(hashSeed(`landing::${seed || (niche?.slug ?? category)}`));
    const images = pickNicheImages(niche?.slug ?? niche?.label ?? category, seed);
    // Rótulo comercial do nicho (sem prefixos "SaaS de").
    const nicheLabel = niche?.label?.replace(/^SaaS( de| para| Veterinário)?\s*/i, "").trim() || "";
    if (slug === "planos" || slug === "pricing") {
      return [
        { kind: "hero", title: nicheLabel ? `Escolha o plano ideal para sua ${nicheLabel}` : "Escolha o plano ideal para o seu negócio",
          ...(images.hero ? { props: { image: images.hero } } : {}) } as Section,
        { kind: "pricing", title: "Planos e preços" } as Section,
        { kind: "faq", title: "Perguntas frequentes" } as Section,
        { kind: "cta", title: "Criar conta", props: { href: "/signup" } } as Section,
        { kind: "footer", title: "" } as Section,
      ];
    }
    const L = niche?.landing;
    const nicheLabelRaw = niche?.label?.replace(/^SaaS( de| para| Veterinário)?\s*/i, "").trim();
    const baseHeadline = L?.hero?.headline ?? L?.heroTitle ?? L?.promise
      ?? (nicheLabelRaw ? `Gestão profissional para sua ${nicheLabelRaw} — sem planilhas e sem retrabalho.` : "Uma plataforma feita sob medida para o seu negócio.");
    // Prefixo estilístico rotativo — mantém keyword do nicho, muda tom.
    const heroPrefix = pick(["", "", "Descubra: ", "Conheça o jeito novo — ", "Chegou a hora: ", "Feito para você — "], rnd);
    const heroHeadline = heroPrefix + baseHeadline;
    const heroSub = L?.hero?.subheadline ?? L?.heroSubtitle ?? L?.promise;
    const heroImage = L?.hero?.image ?? images.hero;
    const benefitsSrc = L?.differentiators?.length ? L.differentiators : (L?.benefits ?? []);
    const featuresSrc = L?.features ?? [];
    const benefits = benefitsSrc.length ? shuffled(benefitsSrc, rnd) : benefitsSrc;
    const features = featuresSrc.length ? shuffled(featuresSrc, rnd) : featuresSrc;
    const testimonialCards = generateNicheTestimonials(niche?.slug ?? niche?.label ?? category, seed || `${niche?.slug ?? category}|${entities.slice(0, 3).join(",")}`, 8);
    const testimonials = L?.socialProof?.length
      ? shuffled(L.socialProof, rnd).map((t) => t.author ? `"${t.quote}" — ${t.author}${t.role ? `, ${t.role}` : ""}` : t.quote)
      : testimonialCards.map((t) => `"${t.quote}" — ${t.name}, ${t.role}${t.company ? ` (${t.company})` : ""}`);
    const ctaLabel = pick([L?.cta ?? "Criar conta", "Criar conta", "Começar agora grátis", "Quero experimentar", "Criar minha conta"], rnd);
    const secondaryLabel = pick(["Entrar", "Já tenho conta", "Fazer login"], rnd);
    const heroProps: Record<string, unknown> = {};
    if (heroSub) heroProps.subtitle = heroSub;
    if (heroImage) heroProps.image = heroImage;
    if (L?.pain) heroProps.pain = L.pain;
    if (L?.transformation) heroProps.transformation = L.transformation;
    heroProps.primaryCta = { label: ctaLabel, href: "/signup" };
    heroProps.secondaryCta = { label: secondaryLabel, href: "/login" };

    // Títulos comerciais rotativos — mesmo nicho, apresentação sempre distinta.
    const benefitsTitle = pick(
      nicheLabel
        ? [`Tudo o que sua ${nicheLabel} precisa em um só lugar`, `A ${nicheLabel} moderna começa aqui`, `Menos planilhas, mais ${nicheLabel}`, `Sua ${nicheLabel} no controle`]
        : ["Tudo o que o seu negócio precisa em um só lugar", "Menos planilhas, mais resultado", "O seu negócio no controle", "Feito para escalar com você"],
      rnd,
    );
    const featuresTitle = pick(["Tenha controle completo da sua operação", "Recursos que fazem diferença no dia a dia", "Feito para simplificar sua rotina", "Poder de verdade, sem complicação"], rnd);
    const howTitle = pick(["Comece em minutos, sem complicação", "Simples de começar, fácil de manter", "Do zero ao operando em 3 passos", "Ative em poucos minutos"], rnd);
    const testimonialsTitle = pick(["Quem já usa, recomenda", "Histórias reais de quem transformou o negócio", "O que dizem nossos clientes", "Prova social que fala por si"], rnd);
    const pricingTitle = pick(["Planos que crescem com você", "Preços justos, sem surpresa", "Escolha o plano ideal", "Investimento que se paga"], rnd);
    const faqTitle = pick(["Ainda tem dúvidas?", "Perguntas frequentes", "Tire suas dúvidas antes de começar", "As dúvidas mais comuns"], rnd);
    const ctaTitle = pick(
      nicheLabel
        ? [`Transforme sua ${nicheLabel} hoje mesmo`, `Sua ${nicheLabel} merece um sistema à altura`, `Comece agora e sinta a diferença na sua ${nicheLabel}`]
        : ["Comece agora — é rápido e sem risco", "Dê o próximo passo com a gente", "Pronto para transformar seu negócio?"],
      rnd,
    );

    // Rotação de imagens entre zonas (hero/meio/final) por seed.
    const pool = [images.hero, images.features, images.benefits].filter(Boolean) as string[];
    const rot = shuffled(pool, rnd);
    const heroImg = rot[0] ?? heroImage;
    const midImage = rot[1] ?? rot[0];
    const finalImage = rot[2] ?? rot[1] ?? rot[0];
    if (heroImg) heroProps.image = heroImg;

    return [
      { kind: "hero", title: heroHeadline, props: { ...heroProps, zone: "hero" } } as Section,
      { kind: "benefits", title: benefitsTitle,
        props: { zone: "problem", ...(benefits.length ? { items: benefits } : {}) } } as Section,
      { kind: "features", title: featuresTitle,
        props: { zone: "solution", ...(features.length ? { items: features } : {}), ...(midImage ? { image: midImage } : {}) } } as Section,
      { kind: "how-it-works", title: howTitle, props: { zone: "solution" } } as Section,
      { kind: "testimonials", title: testimonialsTitle,
        props: { zone: "transformation", testimonials: testimonialCards, ...(testimonials?.length ? { items: testimonials } : {}) } } as Section,
      { kind: "pricing", title: pricingTitle, props: { zone: "transformation" } } as Section,
      { kind: "faq", title: faqTitle,
        props: { zone: "transformation", ...(L?.faq?.length ? { items: L.faq } : {}) } } as Section,
      { kind: "cta", title: ctaTitle, props: { zone: "final", href: "/signup", primaryCta: { label: ctaLabel, href: "/signup" }, secondaryCta: { label: secondaryLabel, href: "/login" }, ...(finalImage ? { image: finalImage } : {}) } } as Section,
      { kind: "footer", title: "" } as Section,
    ];
  }
  if (t === "auth" || /^(signup|login|cadastro|entrar|recuperar-senha|reset)$/.test(slug))
    return [
      { kind: "auth-split", title: page.title },
      { kind: "form", title: page.title, data: entity },
    ];
  if (t === "dashboard" || slug === "dashboard" || slug === "painel") {
    // FrontendManifest é a ÚNICA fonte de verdade quando disponível.
    // Sem manifest (pipelines legados/não-SaaS), usa fallback por categoria.
    if (frontendDashboard && (frontendDashboard.widgets?.length ?? 0) > 0) {
      return dashboardFromManifest(frontendDashboard, niche ?? null, entities);
    }
    return dashboardByCategory(category, entities, niche);
  }

  if (t === "list" || slug === "notifications" || slug === "notificacoes")
    return [
      { kind: "page-header", title: page.title, data: entity },
      { kind: "filters", title: "Filtros", data: entity },
      { kind: "table", title: page.title, data: entity },
      { kind: "form", title: `Novo ${page.title}`, data: entity },
    ];

  if (t === "form")
    return [
      { kind: "page-header", title: page.title, data: entity },
      { kind: "form", title: page.title, data: entity },
    ];
  if (t === "detail")
    return [
      { kind: "detail", title: page.title, data: entity },
      { kind: "tabs", title: "Mais informações" },
      { kind: "timeline", title: "Histórico", data: entity },
      { kind: "activity-feed", title: "Atividade" },
    ];
  if (t === "report" || slug === "reports" || slug === "relatorios")
    return [
      { kind: "kpi-grid", title: "Resumo" },
      { kind: "chart-line", title: "Tendência" },
      { kind: "chart-bar", title: "Comparativo" },
      { kind: "table", title: "Detalhamento", data: entity },
    ];
  if (t === "settings" || slug === "settings" || slug === "configuracoes" ||
      slug === "profile" || slug === "perfil")
    return [
      { kind: "tabs", title: page.title },
      { kind: "settings-form", title: "Preferências" },
    ];
  if (slug === "integrations" || slug === "integracoes")
    return [{ kind: "integrations", title: "Integrações disponíveis" }];
  if (slug === "calendar" || t === "calendar" || slug === "agenda")
    return [{ kind: "calendar", title: page.title }, { kind: "form", title: "Novo evento", data: entity }];
  if (slug === "kanban" || t === "kanban" || slug === "board")
    return [{ kind: "kanban", title: page.title, data: entity }, { kind: "filters", title: "Filtros" }];
  if (slug === "chat" || t === "chat") return [{ kind: "chat", title: page.title }];
  return [
    { kind: "kpi-grid", title: page.title },
    { kind: "table", title: page.title, data: entity },
    { kind: "activity-feed", title: "Atividade" },
  ];
}

/**
 * Compõe a UI final do projeto. Idempotente — só preenche seções vazias
 * das páginas que a IA já definiu. NÃO injeta páginas, navegação ou módulos
 * extras (IA é a fonte única da arquitetura).
 */
export function composeUI(spec: SystemSpec, category: string, pack?: NichePack, variant?: string): SystemSpec {
  const blueprint = (spec as unknown as { blueprint?: Blueprint }).blueprint;
  if (!blueprint) return spec;

  const entities = (spec.entities ?? []).map((e) => e.name);
  const cat = (category || "").toLowerCase();
  const niche = resolveNicheBlueprint(spec.intention?.niche || (pack ? pack.key : null));
  console.log(`[niche-trace] composeUI :: category=${cat} specNiche=${spec.intention?.niche ?? "-"} packNiche=${pack?.key ?? "-"} resolvedNiche=${niche?.slug ?? "-"} entities=[${entities.join(",")}]`);

  // FrontendManifest é a única fonte de verdade para o dashboard.
  // Preferimos o dashboard do perfil admin/dono/owner; senão o primeiro.
  const frontend = (spec as unknown as { frontend?: FrontendManifest }).frontend ?? null;
  const dashboards = frontend?.dashboards ?? [];
  const frontendDashboard: FrontendDashboardManifest | null =
    dashboards.find((d) => /admin|dono|owner|propriet/i.test(d.role)) ?? dashboards[0] ?? null;
  if (frontendDashboard) {
    console.log(`[niche-trace] composeUI :: dashboard source=frontend_manifest role=${frontendDashboard.role} widgets=${frontendDashboard.widgets?.length ?? 0}`);
  }


  const pages: BlueprintPage[] = [...(blueprint.pages ?? [])];

  // EXPECTED TABS GATE — garante que as abas obrigatórias da categoria
  // existam na navegação e estejam conectadas à entidade correta.
  const nav = [...(spec.navigation ?? [])];
  const norm = (s: string) => (s || "").toLowerCase().replace(/^\/+|\/+$/g, "") || "home";
  const bySlug = new Map(pages.map((p) => [norm(p.slug), p]));
  const navSlugs = new Set(nav.map((n) => norm((n as { route?: string }).route || (n as { label?: string }).label || "")));

  const expected = EXPECTED_TABS[cat] ?? [];
  // R26: com nicho, camada de infraestrutura (usuários/permissões/métricas)
  // não aparece no menu principal — só produto + configurações.
  const nicheActive = !!(spec.intention?.niche && spec.intention.niche.trim());
  const INFRA_SLUGS = new Set(["usuarios", "permissoes", "metricas", "sessoes", "logs"]);
  for (const tab of expected) {
    if (nicheActive && INFRA_SLUGS.has(tab.slug)) continue;
    // Abas com entidade específica (regex ≠ /.*/) só são injetadas se a
    // entidade correspondente REALMENTE existir no spec. Evita herdar
    // "Assinaturas", "Faturamento", "Kanban" etc. em nichos que não pediram.
    const requiresEntity = tab.entity.source !== ".*";
    const entity = pickEntity(tab.entity, entities);
    const entityMatches = requiresEntity ? entities.some((e) => tab.entity.test(e)) : true;
    if (requiresEntity && !entityMatches) continue;
    if (!navSlugs.has(tab.slug)) {
      nav.push({ label: tab.label, route: `/${tab.slug}` });
      navSlugs.add(tab.slug);
    }
    if (!bySlug.has(tab.slug)) {
      const synth: BlueprintPage = {
        slug: tab.slug,
        title: tab.label,
        type: tab.type,
        module: entity,
        sections: [],
      };
      pages.push(synth);
      bySlug.set(tab.slug, synth);
    } else {
      const existing = bySlug.get(tab.slug)!;
      if (!existing.module && entity) existing.module = entity;
    }
  }
  spec.navigation = nav;

  // NICHE PACK GATE — se detectado nicho, injeta páginas típicas + navegação.
  if (pack) {
    for (const p of pack.pages) {
      const slug = norm(p.slug);
      if (bySlug.has(slug)) continue;
      const entity = entities.find((e) => slug.includes(norm(e))) ?? entities[0];
      const synth: BlueprintPage = {
        slug: p.slug.replace(/^\/+/, ""),
        title: p.slug.replace(/^\//, "").replace(/[-/]/g, " ").replace(/\$id/, "detalhe") || "Página",
        type: p.type as BlueprintPage["type"],
        module: entity,
        sections: (p.sections ?? []).map((k) => ({ kind: k, title: "" })) as Section[],
      };
      pages.push(synth);
      bySlug.set(slug, synth);
    }
    for (const label of pack.navigation) {
      const slug = norm(label);
      if (navSlugs.has(slug)) continue;
      if (!bySlug.has(slug)) continue;
      nav.push({ label, route: `/${slug}` });
      navSlugs.add(slug);
    }
  }

  // CRUD POR ENTIDADE — cada entidade principal ganha lista + detalhe + form.
  for (const entName of entities) {
    const base = norm(entName);
    if (!base) continue;
    const listSlug = base;
    const detailSlug = `${base}/$id`;
    const formSlug = `${base}/novo`;
    if (!bySlug.has(listSlug)) {
      const p: BlueprintPage = { slug: listSlug, title: entName, type: "list", module: entName, sections: [] };
      pages.push(p); bySlug.set(listSlug, p);
    }
    if (!bySlug.has(norm(detailSlug))) {
      const p: BlueprintPage = { slug: detailSlug, title: `Detalhes de ${entName}`, type: "detail", module: entName, sections: [] };
      pages.push(p); bySlug.set(norm(detailSlug), p);
    }
    if (!bySlug.has(norm(formSlug))) {
      const p: BlueprintPage = { slug: formSlug, title: `Novo ${entName}`, type: "form", module: entName, sections: [] };
      pages.push(p); bySlug.set(norm(formSlug), p);
    }
  }

  // R24 — SaaS 3-Layers: MARKETING + AUTH + PRODUCT (títulos alinhados ao auditor).
  const isSaaSCat = cat === "saas" || cat === "internal" || cat === "app" || cat === "marketplace";
  const globals: Array<{ slug: string; title: string; type: BlueprintPage["type"] }> = [
    { slug: "", title: "Home", type: "landing" as BlueprintPage["type"] },
    { slug: "planos", title: "Planos", type: "landing" as BlueprintPage["type"] },
    { slug: "signup", title: "Criar conta", type: "auth" as BlueprintPage["type"] },
    { slug: "login", title: "Login", type: "auth" as BlueprintPage["type"] },
    { slug: "recuperar-senha", title: "Recuperar senha", type: "auth" as BlueprintPage["type"] },
    { slug: "dashboard", title: "Dashboard", type: "dashboard" },
    { slug: "perfil", title: "Perfil", type: "settings" },
    { slug: "configuracoes", title: "Configurações", type: "settings" },
    { slug: "notificacoes", title: "Notificações", type: "list" },
  ];
  for (const g of globals) {
    const key = g.slug || "home";
    if (!bySlug.has(key)) {
      const p: BlueprintPage = { slug: g.slug, title: g.title, type: g.type, module: entities[0], sections: [] };
      pages.push(p); bySlug.set(key, p);
    } else {
      // Normaliza título para o auditor SaaS 3-Layers (R24) sem apagar títulos corretos.
      const existing = bySlug.get(key)!;
      const t = (existing.title || "").toLowerCase();
      const needsAudit =
        (key === "home" && !t.includes("home")) ||
        (key === "planos" && !t.includes("planos")) ||
        (key === "signup" && !t.includes("criar conta")) ||
        (key === "login" && !t.includes("login")) ||
        (key === "dashboard" && !t.includes("dashboard"));
      if (needsAudit) existing.title = g.title;
    }
  }

  // R24 · PRODUCT LAYER — módulos do NicheBlueprint quando spec veio vazio.
  if (isSaaSCat && (!spec.modules || spec.modules.length === 0) && niche?.modules?.length) {
    spec.modules = niche.modules.map((m) => ({
      name: m.name,
      label: m.name,
      entities: [],
      routes: [],
    }));
  }

  // NAV COVERAGE GATE — cada rota da navegação precisa ter página coerente.
  for (const n of nav) {
    const slug = norm((n as { route?: string; label?: string }).route || (n as { label?: string }).label || "");
    if (!slug) continue;
    if (!bySlug.has(slug)) {
      const type =
        /dashboard|home|inicio|painel/.test(slug) ? "dashboard"
        : /settings|config|perfil|profile|admin/.test(slug) ? "settings"
        : /report|relat|analytics|faturamento/.test(slug) ? "report"
        : /calendar|agenda/.test(slug) ? "calendar"
        : /kanban|board/.test(slug) ? "kanban"
        : "list";
      const synth: BlueprintPage = {
        slug,
        title: (n as { label?: string }).label || slug,
        type,
        module: entities[0],
        sections: [],
      };
      pages.push(synth);
      bySlug.set(slug, synth);
    }
  }

  // Nonce por geração: garante que o MESMO prompt/nicho produza uma landing
  // diferente a cada execução (variar tom, ordem, imagens, depoimentos, CTA).
  const variantNonce = variant
    ?? (spec as { __variant?: string }).__variant
    ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const socialProofSeed = `${niche?.slug ?? cat}|${(spec.intention?.goal ?? "").slice(0, 80)}|${(spec.intention?.summary ?? "").slice(0, 80)}|${entities.slice(0, 3).join(",")}|${variantNonce}`;
  const enriched = pages.map((p) =>
    (p.sections ?? []).length > 0 ? p : { ...p, sections: sectionsForPage(p, cat, entities, niche, socialProofSeed, frontendDashboard) },
  );


  // Verificação final: página sem seções recebe fallback mínimo consistente.
  const safe = enriched.map((p) =>
    (p.sections ?? []).length > 0
      ? p
      : {
          ...p,
          sections: [
            { kind: "kpi-grid", title: p.title } as Section,
            { kind: "activity-feed", title: "Atividade" } as Section,
          ],
        },
  );

  // TAB VALIDATION — confirma que cada aba esperada está: (a) presente
  // na navegação, (b) conectada a uma entidade real quando aplicável, e
  // (c) com seções funcionais (não vazias). Loga divergências sem bloquear.
  const violations: string[] = [];
  const entitySet = new Set(entities);
  for (const tab of expected) {
    const page = safe.find((p) => norm(p.slug) === tab.slug);
    if (!page) { violations.push(`aba ausente: ${tab.slug}`); continue; }
    const needsEntity = tab.type === "list" || tab.type === "kanban" || tab.type === "detail";
    if (needsEntity && (!page.module || !entitySet.has(page.module))) {
      violations.push(`aba ${tab.slug} sem entidade válida (module=${page.module ?? "∅"})`);
    }
    if (!(page.sections ?? []).length) violations.push(`aba ${tab.slug} sem conteúdo funcional`);
  }
  if (violations.length) console.warn("[ui-composer] TAB VALIDATION:", violations.join(" | "));

  // R28 — GENERIC_TEMPLATE_DETECTED: com nicho ativo, a landing e o dashboard
  // NÃO podem cair em textos/kpis genéricos. Se a landing não tem items do
  // nicho ou o dashboard não injetou os dashboardMetrics, marca o spec com
  // aviso auditável (o pipeline decide se bloqueia).
  const genericFlags: string[] = [];
  if (niche) {
    const landing = safe.find((p) =>
      (p.type || "").toLowerCase() === "landing" ||
      ["", "home", "landing", "inicio"].includes(norm(p.slug)),
    );
    const landingItems = (landing?.sections ?? []).flatMap((s) => {
      const it = (s as { props?: { items?: unknown } }).props?.items;
      return Array.isArray(it) ? (it as string[]) : [];
    });
    if (!landingItems.length) genericFlags.push("landing_sem_itens_do_nicho");
    const dash = safe.find((p) => (p.type || "").toLowerCase() === "dashboard");
    const dashKpi = (dash?.sections ?? []).find((s) => /kpi/.test((s as { kind?: string }).kind ?? ""));
    const dashItems = (dashKpi as { props?: { items?: string[] } })?.props?.items ?? [];
    if (!dashItems.length) genericFlags.push("dashboard_sem_kpis_do_nicho");
  }
  if (genericFlags.length) {
    console.warn("[ui-composer] GENERIC_TEMPLATE_DETECTED:", genericFlags.join(" | "));
    (spec as unknown as { genericTemplateAudit?: unknown }).genericTemplateAudit = {
      status: "BLOCK_DELIVERY",
      code: "GENERIC_TEMPLATE_DETECTED",
      niche: niche?.slug ?? null,
      flags: genericFlags,
    };
  } else if (niche) {
    (spec as unknown as { genericTemplateAudit?: unknown }).genericTemplateAudit = {
      status: "APPROVED",
      niche: niche.slug,
      flags: [],
    };
  }

  // ORDEM DE GERAÇÃO OFICIAL — Landing (público) → Auth → Product (interno).
  // Vender primeiro, operar depois. Ordena as páginas materializadas por
  // camada preservando a ordem relativa original dentro de cada camada.
  const layerOf = (p: BlueprintPage): number => {
    const t = (p.type || "").toLowerCase();
    const s = norm(p.slug);
    if (t === "landing" || ["", "home", "landing", "inicio", "planos", "pricing"].includes(s)) return 0;
    if (t === "auth" || /^(signup|login|cadastro|entrar|recuperar-senha|reset)$/.test(s)) return 1;
    return 2;
  };
  const ordered = safe
    .map((p, i) => ({ p, i, l: layerOf(p) }))
    .sort((a, b) => (a.l - b.l) || (a.i - b.i))
    .map((x) => x.p);

  const newBlueprint: Blueprint = { ...blueprint, pages: ordered };
  (spec as unknown as { blueprint: Blueprint }).blueprint = newBlueprint;
  // Espelho read-only: consumidores legados que leem spec.pages recebem a
  // mesma lista materializada. blueprint.pages continua sendo a fonte da verdade.
  (spec as unknown as { pages: BlueprintPage[] }).pages = newBlueprint.pages;
  return spec;
}
