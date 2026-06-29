/**
 * COMPLETENESS GATE — valida que o SystemSpec final contém TUDO que o usuário
 * espera ver no preview: dashboard, navegação, CRUDs por entidade, formulários
 * e componentes básicos. Se faltar peça, reconstroi mesclando o engine local
 * (determinístico) antes de liberar para o preview.
 */
import type { SystemSpec } from "./system-spec.server";

export type CompletenessIssue =
  | "NO_DASHBOARD"
  | "NO_NAVIGATION"
  | "NO_MODULES"
  | "NO_COMPONENTS"
  | "ENTITY_WITHOUT_LIST"
  | "ENTITY_WITHOUT_FORM"
  | "ENTITY_WITHOUT_DETAIL"
  | "EMPTY_PAGE";

export function validateCompleteness(spec: SystemSpec): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const pages = spec.pages ?? [];
  const entities = spec.entities ?? [];

  if (!pages.some((p) => p.type === "dashboard")) issues.push("NO_DASHBOARD");
  if (!(spec.navigation ?? []).length) issues.push("NO_NAVIGATION");
  if (!(spec.modules ?? []).length) issues.push("NO_MODULES");
  if (!(spec.components ?? []).length) issues.push("NO_COMPONENTS");

  for (const e of entities) {
    const ePages = pages.filter((p) => p.entity === e.name);
    if (!ePages.some((p) => p.type === "list")) issues.push(`ENTITY_WITHOUT_LIST:${e.name}`);
    if (!ePages.some((p) => p.type === "form")) issues.push(`ENTITY_WITHOUT_FORM:${e.name}`);
    if (!ePages.some((p) => p.type === "detail")) issues.push(`ENTITY_WITHOUT_DETAIL:${e.name}`);
  }

  for (const p of pages) {
    if (!(p.components ?? []).length && p.type !== "auth") issues.push(`EMPTY_PAGE:${p.slug}`);
  }

  return { ok: issues.length === 0, issues };
}

/** Mescla local em cima do spec da IA, preenchendo só o que está faltando. */
export function reconcileWithLocal(aiSpec: SystemSpec, localSpec: SystemSpec): SystemSpec {
  const pages = [...(aiSpec.pages ?? [])];
  const slugs = new Set(pages.map((p) => p.slug));
  for (const p of localSpec.pages ?? []) {
    if (!slugs.has(p.slug)) {
      pages.push(p);
      slugs.add(p.slug);
    }
  }

  const navRoutes = new Set((aiSpec.navigation ?? []).map((n) => n.route));
  const navigation = [...(aiSpec.navigation ?? [])];
  for (const n of localSpec.navigation ?? []) {
    if (!navRoutes.has(n.route)) {
      navigation.push(n);
      navRoutes.add(n.route);
    }
  }

  const compNames = new Set((aiSpec.components ?? []).map((c) => c.name));
  const components = [...(aiSpec.components ?? [])];
  for (const c of localSpec.components ?? []) {
    if (!compNames.has(c.name)) {
      components.push(c);
      compNames.add(c.name);
    }
  }

  const modNames = new Set((aiSpec.modules ?? []).map((m) => m.name));
  const modules = [...(aiSpec.modules ?? [])];
  for (const m of localSpec.modules ?? []) {
    if (!modNames.has(m.name)) {
      modules.push(m);
      modNames.add(m.name);
    }
  }

  const routePaths = new Set((aiSpec.routes ?? []).map((r) => r.path));
  const routes = [...(aiSpec.routes ?? [])];
  for (const r of localSpec.routes ?? []) {
    if (!routePaths.has(r.path)) {
      routes.push(r);
      routePaths.add(r.path);
    }
  }

  // Garante componentes mínimos em páginas vazias.
  const enrichedPages = pages.map((p) => {
    if ((p.components ?? []).length) return p;
    if (p.type === "list") return { ...p, components: ["table", "search", "filters", "pagination"] };
    if (p.type === "form") return { ...p, components: ["form"] };
    if (p.type === "detail") return { ...p, components: ["card", "tabs"] };
    if (p.type === "dashboard") return { ...p, components: ["sidebar", "topbar", "kpi", "chart"] };
    if (p.type === "report") return { ...p, components: ["chart", "table"] };
    if (p.type === "settings") return { ...p, components: ["form", "tabs"] };
    return { ...p, components: ["card"] };
  });

  return {
    ...aiSpec,
    modules,
    pages: enrichedPages,
    routes,
    components,
    navigation,
  };
}
