/**
 * NEXORA — Project Architect Brain.
 *
 * Deriva a ARQUITETURA de um projeto EXCLUSIVAMENTE a partir do
 * Documento Mestre (MD). Sem templates fixos, sem dashboard padrão, sem menu
 * padrão, sem entidades padrão. Tudo emerge das respostas do Wizard.
 *
 * Cérebros downstream (Landing, Dashboard, Banco, Backend, Copywriter)
 * consomem `ProjectArchitecture` como contrato oficial.
 */
import type { MasterDocument } from "./master-document.server";
import {
  getModules,
  getRoles,
  getDashboards,
  getIntegrations,
  getAutomations,
  getAiFeatures,
  getNiche,
  getGoal,
  getAudience,
  getPalette,
  getTypography,
  getDesignStyles,
  getLandingEnabled,
  getLandingPages,
  getLandingElements,
} from "./master-document-accessors";

export type ArchitectEntity = {
  name: string;
  origin: string; // módulo que originou
  fields: string[];
  relations: string[];
};

export type ArchitectRoute = {
  path: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  origin: string;
  requires: string[]; // perfis
};

export type ArchitectMenuItem = {
  label: string;
  slug: string;
  origin: string;
  visibleTo: string[];
};

export type ArchitectDashboard = {
  role: string;
  kpis: string[];
  widgets: string[];
  layout: "grid" | "kanban" | "list" | "split" | "cards" | "hero-metrics" | "timeline" | "map";
};

export type ArchitectLandingSection = {
  kind: string;
  origin: string; // objetivo|problema|diferencial|módulo|público
};

export type ProjectArchitecture = {
  source: "master_document";
  niche: string | null;
  modules: string[];
  roles: string[];
  permissions: Record<string, string[]>;
  entities: ArchitectEntity[];
  routes: ArchitectRoute[];
  menus: Record<string, ArchitectMenuItem[]>; // por perfil
  dashboards: ArchitectDashboard[];
  landing: {
    enabled: boolean;
    sections: ArchitectLandingSection[];
    pages: string[];
    tone: string;
  };
  integrations: string[];
  automations: string[];
  ai: string[];
  branding: {
    palette: string | null;
    typography: string | null;
    styles: string[];
  };
  signature: string; // hash leve para auditoria de originalidade
};

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function pickLayout(role: string, module: string, seed: number): ArchitectDashboard["layout"] {
  const layouts: ArchitectDashboard["layout"][] = [
    "grid",
    "kanban",
    "list",
    "split",
    "cards",
    "hero-metrics",
    "timeline",
    "map",
  ];
  const h = (role + "|" + module).split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, seed);
  return layouts[h % layouts.length];
}

function deriveEntities(modules: string[]): ArchitectEntity[] {
  // Cada módulo vira 1..N entidades a partir do próprio nome — nenhum
  // fallback genérico (nada de "Usuario/Cliente/Registro" fixo).
  const out: ArchitectEntity[] = [];
  for (const m of modules) {
    const base = m.trim();
    if (!base) continue;
    out.push({
      name: base.replace(/\s+/g, ""),
      origin: m,
      fields: ["id", "created_at", "updated_at", "owner_id", `${slug(base).replace(/-/g, "_")}_ref`],
      relations: [],
    });
  }
  return out;
}

function deriveRoutes(modules: string[], roles: string[]): ArchitectRoute[] {
  const out: ArchitectRoute[] = [];
  const primary = roles[0] ?? "admin";
  for (const m of modules) {
    const p = `/api/${slug(m)}`;
    out.push({ path: p, method: "GET", origin: m, requires: roles.slice() });
    out.push({ path: p, method: "POST", origin: m, requires: [primary] });
    out.push({ path: `${p}/$id`, method: "PUT", origin: m, requires: [primary] });
    out.push({ path: `${p}/$id`, method: "DELETE", origin: m, requires: [primary] });
  }
  return out;
}

function deriveMenus(
  modules: string[],
  roles: string[],
  permissions: Record<string, string[]>,
): Record<string, ArchitectMenuItem[]> {
  const out: Record<string, ArchitectMenuItem[]> = {};
  for (const role of roles) {
    const allowed = permissions[role] ?? modules;
    out[role] = allowed
      .filter((m) => modules.includes(m) || allowed === modules)
      .map((m) => ({ label: m, slug: slug(m), origin: m, visibleTo: [role] }));
  }
  return out;
}

function deriveDashboards(md: MasterDocument, modules: string[], seed: number): ArchitectDashboard[] {
  const dashConfigs = getDashboards(md);
  if (dashConfigs.length === 0) return [];
  return dashConfigs.map((d, i) => ({
    role: d.name,
    kpis: d.kpis.length ? d.kpis.slice() : modules.slice(0, 3).map((m) => `Total de ${m}`),
    widgets: modules.slice(0, 4).map((m) => `${m} — visão rápida`),
    layout: pickLayout(d.name, modules[i % Math.max(1, modules.length)] ?? "", seed),
  }));
}

function deriveLanding(md: MasterDocument): ProjectArchitecture["landing"] {
  const enabled = getLandingEnabled(md);
  if (!enabled) return { enabled: false, sections: [], pages: [], tone: "n/a" };
  const sections: ArchitectLandingSection[] = [];
  const goal = getGoal(md);
  const audience = getAudience(md);
  const modules = getModules(md);
  if (goal) sections.push({ kind: "hero", origin: "objetivo" });
  if (audience) sections.push({ kind: "audience", origin: "público" });
  if (modules.length) sections.push({ kind: "features", origin: "módulos" });
  const extras = getLandingElements(md);
  for (const e of extras) sections.push({ kind: slug(e), origin: `extra:${e}` });
  sections.push({ kind: "cta", origin: "objetivo" });
  const styles = getDesignStyles(md).join(" ").toLowerCase();
  const tone = /premium|luxo/.test(styles)
    ? "premium"
    : /tech|dark|neon/.test(styles)
      ? "tecnológico"
      : /minimal|clean/.test(styles)
        ? "minimalista"
        : "moderno";
  return { enabled: true, sections, pages: getLandingPages(md), tone };
}

function computeSignature(a: Omit<ProjectArchitecture, "signature">): string {
  const key = JSON.stringify({
    m: a.modules,
    r: a.roles,
    d: a.dashboards.map((x) => [x.role, x.layout, x.kpis.length]),
    l: a.landing.sections.map((s) => s.kind),
    e: a.entities.map((x) => x.name),
    i: a.integrations,
    b: [a.branding.palette, a.branding.typography, ...a.branding.styles],
  });
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  return h.toString(16);
}

export function buildArchitectureFromMaster(md: MasterDocument, seed = 1): ProjectArchitecture {
  const modules = getModules(md);
  const roles = getRoles(md);
  const permissions: Record<string, string[]> = {};
  for (const r of roles) permissions[r] = md.users?.permissions?.[r] ?? modules.slice();

  const entities = deriveEntities(modules);
  const routes = deriveRoutes(modules, roles);
  const menus = deriveMenus(modules, roles, permissions);
  const dashboards = deriveDashboards(md, modules, seed);
  const landing = deriveLanding(md);

  const base: Omit<ProjectArchitecture, "signature"> = {
    source: "master_document",
    niche: getNiche(md) || null,
    modules,
    roles,
    permissions,
    entities,
    routes,
    menus,
    dashboards,
    landing,
    integrations: getIntegrations(md),
    automations: getAutomations(md),
    ai: getAiFeatures(md),
    branding: {
      palette: getPalette(md) || null,
      typography: getTypography(md) || null,
      styles: getDesignStyles(md),
    },
  };
  return { ...base, signature: computeSignature(base) };
}

export type ArchitectureAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  coverage: {
    modules: number;
    roles: number;
    dashboards: number;
    entities: number;
    routes: number;
  };
};

/** Confere que a arquitetura NÃO contém itens fora do MD. */
export function auditArchitectureAgainstMaster(
  arch: ProjectArchitecture,
  md: MasterDocument,
): ArchitectureAudit {
  const errors: string[] = [];
  const warnings: string[] = [];
  const modules = new Set(getModules(md));
  for (const m of arch.modules) if (!modules.has(m)) errors.push(`módulo fora do MD: ${m}`);
  const roles = new Set(getRoles(md));
  for (const r of arch.roles) if (!roles.has(r)) errors.push(`perfil fora do MD: ${r}`);
  for (const d of arch.dashboards) {
    if (!roles.has(d.role)) errors.push(`dashboard para perfil não declarado: ${d.role}`);
  }
  if (arch.landing.enabled !== getLandingEnabled(md)) {
    errors.push("landing.enabled diverge do MD");
  }
  if (!arch.modules.length) warnings.push("nenhum módulo no MD — arquitetura vazia");
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    coverage: {
      modules: arch.modules.length,
      roles: arch.roles.length,
      dashboards: arch.dashboards.length,
      entities: arch.entities.length,
      routes: arch.routes.length,
    },
  };
}
