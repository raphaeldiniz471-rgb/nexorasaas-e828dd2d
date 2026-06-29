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

type Section = NonNullable<BlueprintPage["sections"]>[number];

const ESSENTIAL_PAGES: Array<{ slug: string; title: string; type: string }> = [
  { slug: "dashboard", title: "Dashboard", type: "dashboard" },
  { slug: "reports", title: "Relatórios", type: "report" },
  { slug: "notifications", title: "Notificações", type: "list" },
  { slug: "integrations", title: "Integrações", type: "settings" },
  { slug: "profile", title: "Perfil", type: "settings" },
  { slug: "settings", title: "Configurações", type: "settings" },
];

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
  const slug = (page.slug || "").toLowerCase();
  if (t === "dashboard" || slug === "dashboard" || slug === "home")
    return dashboardByCategory(category, entities);
  if (t === "list" || slug === "notifications")
    return [
      { kind: "table", title: page.title, data: page.module ?? entities[0] },
      { kind: "activity-feed", title: "Histórico" },
    ];
  if (t === "form")
    return [{ kind: "form", title: page.title, data: page.module ?? entities[0] }];
  if (t === "detail")
    return [
      { kind: "detail", title: page.title, data: page.module ?? entities[0] },
      { kind: "tabs", title: "Mais informações" },
    ];
  if (t === "report" || slug === "reports")
    return [
      { kind: "kpi-grid", title: "Resumo" },
      { kind: "chart-line", title: "Tendência" },
      { kind: "chart-bar", title: "Comparativo" },
      { kind: "table", title: "Detalhamento" },
    ];
  if (t === "settings" || slug === "settings" || slug === "profile")
    return [
      { kind: "tabs", title: page.title },
      { kind: "settings-form", title: "Preferências" },
    ];
  if (slug === "integrations")
    return [{ kind: "integrations", title: "Integrações disponíveis" }];
  if (slug === "calendar" || t === "calendar")
    return [{ kind: "calendar", title: page.title }];
  if (slug === "kanban" || t === "kanban")
    return [{ kind: "kanban", title: page.title, data: entities[0] }];
  if (slug === "chat" || t === "chat") return [{ kind: "chat", title: page.title }];
  return [
    { kind: "kpi-grid", title: page.title },
    { kind: "activity-feed", title: "Atividade" },
  ];
}

/**
 * Compõe a UI final do projeto. Idempotente — só preenche seções vazias
 * das páginas que a IA já definiu. NÃO injeta páginas, navegação ou módulos
 * extras (IA é a fonte única da arquitetura).
 */
export function composeUI(spec: SystemSpec, category: string): SystemSpec {
  const blueprint = (spec as unknown as { blueprint?: Blueprint }).blueprint;
  if (!blueprint) return spec;

  const entities = (spec.entities ?? []).map((e) => e.name);
  const cat = (category || "").toLowerCase();

  const pages: BlueprintPage[] = blueprint.pages ?? [];
  // Preenche seções faltantes apenas em páginas existentes.
  const enriched = pages.map((p) =>
    (p.sections ?? []).length > 0 ? p : { ...p, sections: sectionsForPage(p, cat, entities) },
  );

  const newBlueprint: Blueprint = { ...blueprint, pages: enriched };
  (spec as unknown as { blueprint: Blueprint }).blueprint = newBlueprint;
  return spec;
}
