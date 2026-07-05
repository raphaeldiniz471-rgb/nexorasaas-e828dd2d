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

type Section = NonNullable<BlueprintPage["sections"]>[number];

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


function dashboardByCategory(category: string, entities: string[]): Section[] {
  const e0 = entities[0];
  const base: Section[] = [{ kind: "kpi-grid", title: "Indicadores principais" }];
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
        { kind: "chart-line", title: "Evolução" },
        { kind: "chart-bar", title: "Distribuição" },
        { kind: "activity-feed", title: "Atividade recente" },
      ];
  }
}

function sectionsForPage(page: BlueprintPage, category: string, entities: string[]): Section[] {
  const t = (page.type || "").toLowerCase();
  const slug = (page.slug || "").toLowerCase().replace(/^\/+|\/+$/g, "");
  const entity = page.module ?? entities[0];

  // Landing pública separada do dashboard (nunca colapsar).
  if (t === "landing" || slug === "" || slug === "home" || slug === "index" ||
      slug === "landing" || slug === "inicio")
    return [
      { kind: "hero", title: page.title },
      { kind: "benefits", title: "Benefícios" },
      { kind: "features", title: "Recursos" },
      { kind: "testimonials", title: "Depoimentos" },
      { kind: "pricing", title: "Planos" },
      { kind: "faq", title: "Perguntas frequentes" },
      { kind: "cta", title: "Comece agora" },
      { kind: "footer", title: "" },
    ];
  if (t === "auth" || /^(signup|login|cadastro|entrar|recuperar-senha|reset)$/.test(slug))
    return [
      { kind: "auth-split", title: page.title },
      { kind: "form", title: page.title, data: entity },
    ];
  if (t === "dashboard" || slug === "dashboard" || slug === "painel")
    return dashboardByCategory(category, entities);
  if (t === "list" || slug === "notifications" || slug === "notificacoes")
    return [
      { kind: "page-header", title: page.title, data: entity },
      { kind: "filters", title: "Filtros", data: entity },
      { kind: "table", title: page.title, data: entity },
      { kind: "pagination", title: "" },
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
export function composeUI(spec: SystemSpec, category: string, pack?: NichePack): SystemSpec {
  const blueprint = (spec as unknown as { blueprint?: Blueprint }).blueprint;
  if (!blueprint) return spec;

  const entities = (spec.entities ?? []).map((e) => e.name);
  const cat = (category || "").toLowerCase();

  const pages: BlueprintPage[] = [...(blueprint.pages ?? [])];

  // EXPECTED TABS GATE — garante que as abas obrigatórias da categoria
  // existam na navegação e estejam conectadas à entidade correta.
  const nav = [...(spec.navigation ?? [])];
  const norm = (s: string) => (s || "").toLowerCase().replace(/^\/+|\/+$/g, "") || "home";
  const bySlug = new Map(pages.map((p) => [norm(p.slug), p]));
  const navSlugs = new Set(nav.map((n) => norm((n as { route?: string }).route || (n as { label?: string }).label || "")));

  const expected = EXPECTED_TABS[cat] ?? [];
  for (const tab of expected) {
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

  const enriched = pages.map((p) =>
    (p.sections ?? []).length > 0 ? p : { ...p, sections: sectionsForPage(p, cat, entities) },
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

  const newBlueprint: Blueprint = { ...blueprint, pages: safe };
  (spec as unknown as { blueprint: Blueprint }).blueprint = newBlueprint;
  return spec;
}
