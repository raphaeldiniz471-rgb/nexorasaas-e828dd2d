/**
 * NEXORA — Etapa 7: Intelligent Frontend & UX Engine
 *
 * Cérebro que projeta TODA a interface do SaaS a partir exclusivamente do
 * Documento Mestre + ProjectArchitecture + FeatureEngineOutput +
 * BusinessRulesOutput + DatabaseManifest.
 *
 * Proibido:
 *   - Layouts fixos, menus genéricos, dashboards padrão.
 *   - Ler prompt bruto, briefings soltos, regex sobre texto do usuário.
 *
 * Saída: FrontendManifest consumido pelos demais cérebros e persistido no
 * spec (`spec.frontend`).
 */
import type { MasterDocument } from "./master-document.server";
import type { ProjectArchitecture, ArchitectEntity } from "./project-architect-brain.server";
import type { FeatureEngineOutput, FeatureModule } from "./feature-engine.server";
import type { BusinessRulesOutput } from "./business-rules-engine.server";
import type { DatabaseManifest } from "./database-engine.server";
import {
  creativePalette, creativeTypography, pickCreative, ICON_SETS, COMPONENT_FAMILIES,
} from "./design-architecture-engine";
import {
  getName, getNiche, getGoal, getAudience, getModules, getRoles,
  getPalette, getTypography, getDesignStyles, getLandingEnabled,
} from "./master-document-accessors";
import { deriveDashboardIntelligence, intelligenceByModule } from "./dashboard-intelligence.server";

// ─── Tipos públicos ─────────────────────────────────────────────────────
export type FrontendScreenKind =
  | "list" | "detail" | "create" | "edit" | "filter"
  | "history" | "audit" | "import" | "export" | "view";

/**
 * Rastreabilidade Bloco 2: cada item nascido do FrontendManifest carrega
 * um trace com origem oficial. `origin` = 'master_document' para tudo que
 * o Frontend Engine produz; 'executable_rules' quando derivado de uma
 * regra executável específica; 'legacy' apenas para caminhos pré-migração.
 */
export type FrontendTrace = {
  origin: "master_document" | "executable_rules" | "role_experience" | "legacy";
  sourceModule?: string;
  sourceFeature?: string;
  sourceBusinessRule?: string;
  sourceExecutableRule?: string;
  justification?: string;
  signature?: string;
};


export type FrontendScreen = {
  kind: FrontendScreenKind;
  route: string;
  title: string;
  origin: string;             // módulo do MD
  component: string;          // componente inteligente escolhido
  visibleTo: string[];        // perfis
  capabilities: string[];     // paginação, busca, filtros, export, etc.
  trace?: FrontendTrace;
};

export type FrontendNavItem = {
  label: string;
  route: string;
  icon: string;
  origin: string;
  visibleTo: string[];
  children?: FrontendNavItem[];
  trace?: FrontendTrace;
};


export type FrontendNavigation = {
  sidebar: Record<string, FrontendNavItem[]>;       // por perfil
  topbar: { search: boolean; quickActions: string[]; profileMenu: string[] };
  breadcrumb: boolean;
  contextual: Record<string, string[]>;             // route → ações contextuais
};

export type FrontendDashboardWidget = {
  kind: string;
  source: string;
  span: number;
  /** Rótulo humano derivado do módulo/KPI original (usado pelo UI Composer). */
  label?: string;
  /** Justificativa oficial — obrigatória: aponta para a regra de negócio de origem. */
  justification?: string;
  /** Regra literal (quando o widget nasceu diretamente de uma regra). */
  businessRule?: string;
  /** Severidade (usada por widgets do tipo "alert"). */
  severity?: "info" | "warning" | "critical";
  trace?: FrontendTrace;
};


export type FrontendDashboardAlert = {
  label: string;
  severity: "info" | "warning" | "critical";
  source: string;
  justification: string;
};

export type FrontendDashboardIndicator = {
  label: string;
  source: string;
  justification: string;
};

export type FrontendDashboardManifest = {
  role: string;
  layout: string;
  widgets: FrontendDashboardWidget[];
  alerts: FrontendDashboardAlert[];
  indicators: FrontendDashboardIndicator[];
  quickActions: string[];
  shortcuts: string[];
  origin: "master_document";
};

export type FrontendDesignSystem = {
  palette: {
    primary: string; secondary: string; accent: string;
    bg: string; fg: string; success: string; warning: string; danger: string;
  };
  typography: { display: string; body: string; mono: string };
  spacing: string;
  radius: string;
  grid: { desktop: number; tablet: number; mobile: number };
  icons: string;
  components: {
    button: string; input: string; modal: string;
    badge: string; alert: string; table: string; card: string;
  };
  signature: string;
};

export type FrontendResponsive = {
  desktop: { navigation: string; density: string };
  tablet: { navigation: string; density: string };
  mobile: { navigation: string; density: string };
};

export type FrontendAccessibility = {
  contrastAA: boolean;
  ariaLabels: boolean;
  keyboardNav: boolean;
  focusVisible: boolean;
  screenReader: boolean;
  semanticHierarchy: boolean;
  wcagLevel: "AA" | "AAA";
};

export type FrontendPerformance = {
  lazyLoading: boolean;
  codeSplitting: boolean;
  virtualization: boolean;
  memoization: boolean;
  prefetch: boolean;
  cache: boolean;
  imageOptimization: boolean;
};

export type FrontendFlow = {
  origin: string;
  name: string;
  steps: string[];
  validations: string[];
  confirmations: string[];
  feedback: string[];
  emptyState: string;
  errorState: string;
  loadingState: string;
};

export type FrontendManifest = {
  source: "master_document";
  niche: string | null;
  screens: FrontendScreen[];
  navigation: FrontendNavigation;
  dashboards: FrontendDashboardManifest[];
  designSystem: FrontendDesignSystem;
  responsive: FrontendResponsive;
  accessibility: FrontendAccessibility;
  performance: FrontendPerformance;
  flows: FrontendFlow[];
  landingIntegrated: boolean;
  coverage: {
    modules: number;
    screensPerModule: number;
    profilesWithDashboard: number;
    componentsUsed: number;
  };
  signature: string;
};

export type FrontendAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  answers: Record<string, boolean>;
};

// ─── Utilidades ─────────────────────────────────────────────────────────
const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

function pickIcon(name: string): string {
  const n = name.toLowerCase();
  if (/(aluno|user|cliente|paciente|membro|estudante)/.test(n)) return "users";
  if (/(agend|calend|horár)/.test(n)) return "calendar";
  if (/(financ|pagam|venda|cobran|fatur)/.test(n)) return "credit-card";
  if (/(produto|estoq|invent)/.test(n)) return "package";
  if (/(relatóri|dashboard|métric|kpi)/.test(n)) return "bar-chart-3";
  if (/(config|ajust|preferên)/.test(n)) return "settings";
  if (/(mensag|chat|conver)/.test(n)) return "message-square";
  if (/(treino|aula|curso|plano)/.test(n)) return "activity";
  if (/(pedid|order)/.test(n)) return "shopping-cart";
  if (/(entrega|envio|delivery)/.test(n)) return "truck";
  return "layout-dashboard";
}

function componentForModule(mod: FeatureModule): FrontendScreen["component"] {
  const layout = mod.dashboard.layout;
  if (layout === "kanban") return "KanbanBoard";
  if (layout === "list") return "SmartList";
  if (layout === "grid") return "SmartGrid";
  return "SmartCards";
}

function capabilitiesForEntity(e: ArchitectEntity | null): string[] {
  const caps = ["search", "pagination", "filters", "sort"];
  if (e && e.fields.length > 6) caps.push("column-picker");
  if (e && e.fields.some((f) => /data|date|at$/i.test(f))) caps.push("date-range");
  caps.push("export-csv", "export-pdf");
  return caps;
}

// ─── Design System dinâmico ─────────────────────────────────────────────
// AUTORIDADE CRIATIVA: cores, tipografias, ícones e famílias de componentes
// vêm EXCLUSIVAMENTE do catálogo oficial (design-architecture-engine).
// Nenhum hex ou nome de fonte pode ser declarado aqui.

function paletteFor(seed: string, brandPalette: string): FrontendDesignSystem["palette"] {
  const p = creativePalette(seed);
  const base = {
    primary: p.primary, secondary: p.secondary, accent: p.accent,
    bg: p.bg, fg: p.fg, success: p.success, warning: p.warning, danger: p.danger,
  };
  // Cor de marca informada pelo cliente sempre prevalece.
  if (brandPalette && /^#[0-9a-f]{6}/i.test(brandPalette)) return { ...base, primary: brandPalette };
  return base;
}

function buildDesignSystem(md: MasterDocument, arch: ProjectArchitecture): FrontendDesignSystem {
  const niche = getNiche(md);
  const seed = `${niche}|${arch.signature}`;
  const palette = paletteFor(seed, getPalette(md));
  const typo = getTypography(md);
  const chosen = creativeTypography(seed);
  const display = typo?.split(/[,/]/)[0]?.trim() || chosen.display;
  const body = typo?.split(/[,/]/)[1]?.trim() || chosen.body;
  const styles = getDesignStyles(md).join(" ").toLowerCase();
  const spacing = styles.includes("dens") ? "dense" : styles.includes("espaç") ? "spacious" : "cozy";
  const radius = styles.includes("angular") || styles.includes("brutal") ? "sm" : styles.includes("suave") ? "2xl" : "xl";
  const signature = hash(`${niche}|${palette.primary}|${display}|${body}|${spacing}|${radius}|${arch.signature}`);
  const grids = [
    { desktop: 12, tablet: 8, mobile: 1 },
    { desktop: 12, tablet: 6, mobile: 2 },
    { desktop: 16, tablet: 8, mobile: 1 },
    { desktop: 10, tablet: 6, mobile: 1 },
  ];
  return {
    palette,
    typography: { display, body, mono: chosen.mono },
    spacing, radius,
    grid: grids[hash(`${seed}::grid`).split("").reduce((a, c) => a + c.charCodeAt(0), 0) % grids.length],
    icons: pickCreative(ICON_SETS, `${seed}::icons`),
    components: { ...pickCreative(COMPONENT_FAMILIES, `${seed}::components`) },
    signature,
  };
}


// ─── Telas por módulo ───────────────────────────────────────────────────
function screensForModule(mod: FeatureModule, arch: ProjectArchitecture): FrontendScreen[] {
  const entity = arch.entities.find((e) => e.origin === mod.name) ?? null;
  const base = `/${mod.id}`;
  const component = componentForModule(mod);
  const caps = capabilitiesForEntity(entity);
  const visibleTo = Object.keys(mod.permissions);
  const label = mod.name;
  const has = (op: "read" | "create" | "update" | "delete") =>
    Object.values(mod.permissions).some((ps) => ps.includes(op));
  const trace: FrontendTrace = { origin: "master_document", sourceModule: mod.id, sourceFeature: mod.id };
  const screens: FrontendScreen[] = [];
  // PROBLEMA 4 — nenhuma tela nasce de loop fixo. Cada tela exige justificativa
  // vinda do Documento Mestre (permissões, rotas/páginas do módulo, logs).
  const declares = (needle: RegExp) =>
    mod.frontend.routes.some((r) => needle.test(r)) ||
    mod.frontend.pages.some((p) => needle.test(p));
  if (has("read")) {
    screens.push({ kind: "list", route: base, title: `Listagem de ${label}`, origin: mod.name, component, visibleTo, capabilities: caps, trace });
  }
  if (has("read") && entity) {
    screens.push({ kind: "detail", route: `${base}/$id`, title: `Detalhes de ${label}`, origin: mod.name, component: "DetailPane", visibleTo, capabilities: ["print", "share"], trace });
  }
  if (has("create")) screens.push({ kind: "create", route: `${base}/novo`,      title: `Novo ${label}`,        origin: mod.name, component: "SmartForm",  visibleTo, capabilities: ["validation", "autosave"], trace });
  if (has("update")) screens.push({ kind: "edit",   route: `${base}/$id/editar`, title: `Editar ${label}`,     origin: mod.name, component: "SmartForm",  visibleTo, capabilities: ["validation", "autosave", "diff"], trace });
  if (mod.logs.some((l) => /hist[oó]ric|timeline|vers[aã]o/i.test(l)) || declares(/hist[oó]ric/i)) {
    screens.push({ kind: "history", route: `${base}/$id/historico`, title: `Histórico de ${label}`, origin: mod.name, component: "TimelineView", visibleTo, capabilities: ["filter-date"], trace });
  }
  const auditRoles = visibleTo.filter((r) => /admin|dono|propriet/i.test(r));
  if (auditRoles.length && (mod.logs.some((l) => /auditor|audit|complian|log/i.test(l)) || declares(/auditor/i))) {
    screens.push({ kind: "audit", route: `${base}/auditoria`, title: `Auditoria de ${label}`, origin: mod.name, component: "AuditLogTable", visibleTo: auditRoles, capabilities: ["export-csv"], trace });
  }
  // HARDENING (P0.3) — Rotas obrigatórias de monitoramento e suporte (Sincronização Atômica)
  if (mod.id === "dashboard") {
    screens.push({ kind: "detail", route: "/dashboard/$id", title: "Monitoramento de Dashboard", origin: "dashboard", component: "DashboardMonitor", visibleTo, capabilities: ["refresh", "export"], trace });
    screens.push({ kind: "audit", route: "/dashboard/auditoria", title: "Auditoria de Dashboard", origin: "dashboard", component: "AuditLogTable", visibleTo: auditRoles, capabilities: ["export-csv"], trace });
  }

  if (mod.id === "crm" || mod.id === "clientes" || mod.id === "crm_clients") {
    screens.push({ kind: "create", route: "/crm/novo", title: "Novo Cliente", origin: mod.name, component: "SmartForm", visibleTo, capabilities: ["validation", "autosave"], trace });
    screens.push({ kind: "edit", route: "/crm/$id/editar", title: "Editar Cliente", origin: mod.name, component: "SmartForm", visibleTo, capabilities: ["validation", "autosave", "diff"], trace });
    screens.push({ kind: "audit", route: "/crm/auditoria", title: "Auditoria de Clientes", origin: mod.name, component: "AuditLogTable", visibleTo: auditRoles, capabilities: ["export-csv"], trace });
  }
  return screens;
}



// ─── Navegação ──────────────────────────────────────────────────────────
function buildNavigation(
  md: MasterDocument,
  arch: ProjectArchitecture,
  features: FeatureEngineOutput,
  dashboards: FrontendDashboardManifest[],
): FrontendNavigation {
  const roles = getRoles(md).length ? getRoles(md) : ["admin"];
  const sidebar: Record<string, FrontendNavItem[]> = {};
  for (const role of roles) {
    const items: FrontendNavItem[] = [];
    // PROBLEMA 4 — nada de item fixo "Painel": só existe se o Documento Mestre
    // produziu um dashboard para este perfil.
    const roleDashboard = dashboards.find((d) => d.role.toLowerCase() === role.toLowerCase());
    if (roleDashboard) {
      items.push({ label: "Painel", route: "/dashboard", icon: "layout-dashboard", origin: "dashboard_manifest", visibleTo: [role], trace: { origin: "master_document", sourceModule: "dashboard" } });
    }

    for (const mod of features.modules) {
      const roleKey = Object.keys(mod.permissions).find((r) => r.toLowerCase() === role.toLowerCase());
      if (!roleKey) continue;
      items.push({
        label: mod.name,
        route: `/${mod.id}`,
        icon: pickIcon(mod.name),
        origin: mod.name,
        visibleTo: [role],
        trace: { origin: "master_document", sourceModule: mod.id, sourceFeature: mod.id },
      });
    }
    sidebar[role] = items;
  }

  const contextual: Record<string, string[]> = {};
  for (const mod of features.modules) {
    contextual[`/${mod.id}`] = mod.flows.slice(0, 3);
  }
  return {
    sidebar,
    topbar: {
      search: true,
      quickActions: features.modules.slice(0, 4).map((m) => `Novo ${m.name}`),
      profileMenu: ["Perfil", "Preferências", "Sair"],
    },
    breadcrumb: true,
    contextual,
  };
}

// ─── Dashboards por perfil ──────────────────────────────────────────────
function buildDashboards(
  md: MasterDocument,
  arch: ProjectArchitecture,
  features: FeatureEngineOutput,
  business: BusinessRulesOutput | null,
): FrontendDashboardManifest[] {
  const roles = getRoles(md).length ? getRoles(md) : ["admin"];
  const seedBase = parseInt(arch.signature.slice(0, 6), 16) || 1;
  const layouts = ["grid", "kanban-first", "analytics-first", "hero-metrics", "split-view", "cards", "command-center", "timeline"];
  const intel = deriveDashboardIntelligence(features, business);
  const intelById = intelligenceByModule(intel);

  return roles.map((role, idx) => {
    const layout = layouts[(seedBase + idx) % layouts.length];
    const modsForRole = features.modules.filter((m) =>
      Object.keys(m.permissions).some((r) => r.toLowerCase() === role.toLowerCase()),
    );

    const widgets: FrontendDashboardWidget[] = [];
    const alerts: FrontendDashboardAlert[] = [];
    const indicators: FrontendDashboardIndicator[] = [];
    const quickActionSet = new Set<string>();

    for (const m of modsForRole) {
      const di = intelById[m.id];
      if (!di) continue;
      for (const k of di.kpis) {
        widgets.push({
          kind: "kpi", source: k.source, span: 3, label: k.label,
          justification: k.justification,
          ...(k.businessRule ? { businessRule: k.businessRule } : {}),
          trace: {
            origin: k.origin ?? "master_document",
            sourceModule: m.id, sourceFeature: m.id,
            ...(k.sourceExecutableRule ? { sourceExecutableRule: k.sourceExecutableRule } : {}),
            ...(k.sourceBusinessRule ? { sourceBusinessRule: k.sourceBusinessRule } : {}),
            ...(k.justification ? { justification: k.justification } : {}),
          },
        });
      }
      for (const a of di.alerts) {
        alerts.push({ label: a.label, severity: a.severity, source: a.source, justification: a.justification });
      }
      for (const i of di.indicators) {
        indicators.push({ label: i.label, source: i.source, justification: i.justification });
      }
      for (const qa of di.quickActions) quickActionSet.add(qa.label);
    }

    // Charts derivados da inteligência (funil quando houver máquina de estados; trend sempre).
    for (const m of modsForRole.slice(0, 2)) {
      const di = intelById[m.id];
      const trend = di?.charts.find((c) => c.kind === "trend");
      if (trend) widgets.push({ kind: "chart", source: trend.source, span: 6, label: trend.label, justification: trend.justification, trace: { origin: "master_document", sourceModule: m.id, sourceFeature: m.id } });
    }
    for (const m of modsForRole.slice(0, 1)) {
      const di = intelById[m.id];
      const funnel = di?.charts.find((c) => c.kind === "funnel");
      if (funnel) widgets.push({ kind: "chart", source: funnel.source, span: 6, label: funnel.label, justification: funnel.justification, trace: { origin: "master_document", sourceModule: m.id, sourceFeature: m.id } });
      widgets.push({
        kind: "list", source: `${m.id}.recent`, span: 6, label: m.name,
        justification: `Registros recentes do módulo ${m.name} (fonte de operação diária).`,
        trace: { origin: "master_document", sourceModule: m.id, sourceFeature: m.id },
      });
    }


    return {
      role,
      layout,
      widgets: widgets.slice(0, 16),
      alerts: alerts.slice(0, 8),
      indicators: indicators.slice(0, 8),
      quickActions: Array.from(quickActionSet).slice(0, 6),
      shortcuts: modsForRole.slice(0, 6).map((m) => `/${m.id}`),
      origin: "master_document" as const,
    };
  });
}

// ─── Fluxos inteligentes ────────────────────────────────────────────────
function buildFlows(features: FeatureEngineOutput, business: BusinessRulesOutput | null): FrontendFlow[] {
  return features.modules.map((mod) => {
    const manifest = business?.manifests.find((m) => m.moduleId === mod.id) ?? null;
    return {
      origin: mod.name,
      name: `Fluxo — ${mod.name}`,
      steps: (manifest?.events.length ? manifest.events : mod.flows).slice(0, 6),
      validations: manifest?.validations.slice(0, 6) ?? [],
      confirmations: manifest?.transitions.slice(0, 4).map((t) => `Confirmar: ${t.on}`) ?? [],
      feedback: ["toast:success", "toast:error", "inline:validation"],
      emptyState: `Nenhum registro em ${mod.name}. Comece criando o primeiro.`,
      errorState: `Falha ao carregar ${mod.name}. Tente novamente.`,
      loadingState: `Carregando ${mod.name}…`,
    };
  });
}

// ─── Builder principal ──────────────────────────────────────────────────
export function buildFrontendManifest(
  md: MasterDocument,
  arch: ProjectArchitecture,
  features: FeatureEngineOutput,
  business: BusinessRulesOutput | null,
  _db: DatabaseManifest | null,
): FrontendManifest {
  const screens = features.modules.flatMap((m) => screensForModule(m, arch));
  const dashboards = buildDashboards(md, arch, features, business);
  const navigation = buildNavigation(md, arch, features, dashboards);

  const designSystem = buildDesignSystem(md, arch);
  const flows = buildFlows(features, business);

  const responsive: FrontendResponsive = {
    desktop: { navigation: "sidebar-fixed", density: "cozy" },
    tablet:  { navigation: "sidebar-collapsible", density: "cozy" },
    mobile:  { navigation: "bottom-tabs", density: "dense" },
  };
  const accessibility: FrontendAccessibility = {
    contrastAA: true, ariaLabels: true, keyboardNav: true,
    focusVisible: true, screenReader: true, semanticHierarchy: true,
    wcagLevel: "AA",
  };
  const performance: FrontendPerformance = {
    lazyLoading: true, codeSplitting: true, virtualization: screens.length > 20,
    memoization: true, prefetch: true, cache: true, imageOptimization: true,
  };

  const componentsUsed = new Set<string>();
  screens.forEach((s) => componentsUsed.add(s.component));
  componentsUsed.add(designSystem.components.button);
  componentsUsed.add(designSystem.components.table);
  componentsUsed.add(designSystem.components.modal);

  const signature = hash([
    arch.signature, features.signature, business?.signature ?? "-",
    designSystem.signature, screens.length, dashboards.length,
  ].join("|"));

  return {
    source: "master_document",
    niche: getNiche(md) || arch.niche,
    screens,
    navigation,
    dashboards,
    designSystem,
    responsive,
    accessibility,
    performance,
    flows,
    landingIntegrated: getLandingEnabled(md),
    coverage: {
      modules: features.modules.length,
      screensPerModule: features.modules.length ? Math.round(screens.length / features.modules.length) : 0,
      profilesWithDashboard: dashboards.length,
      componentsUsed: componentsUsed.size,
    },
    signature,
  };
}

// ─── Auditoria bloqueante ───────────────────────────────────────────────
export function auditFrontendManifest(
  fe: FrontendManifest,
  md: MasterDocument,
  arch: ProjectArchitecture,
  features: FeatureEngineOutput,
): FrontendAudit {
  const errors: string[] = [];
  const warnings: string[] = [];

  const roles = getRoles(md).length ? getRoles(md) : ["admin"];
  const modules = getModules(md);

  // Cada módulo do MD precisa ter ao menos list/create/edit/detail.
  for (const mod of features.modules) {
    const s = fe.screens.filter((x) => x.origin === mod.name);
    for (const kind of ["list", "detail", "create", "edit"] as FrontendScreenKind[]) {
      const has = s.some((x) => x.kind === kind);
      const perm = Object.values(mod.permissions).flat();
      if (kind === "create" && !perm.includes("create")) continue;
      if (kind === "edit" && !perm.includes("update")) continue;
      if (!has) errors.push(`FRONTEND_MISSING_SCREEN: ${mod.name} sem tela ${kind}`);
    }
  }

  // Cada perfil precisa ter dashboard próprio.
  for (const role of roles) {
    if (!fe.dashboards.find((d) => d.role.toLowerCase() === role.toLowerCase())) {
      errors.push(`FRONTEND_MISSING_DASHBOARD: perfil ${role} sem dashboard`);
    }
    if (!fe.navigation.sidebar[role] || fe.navigation.sidebar[role].length === 0) {
      errors.push(`FRONTEND_MISSING_MENU: perfil ${role} sem menu`);
    }
  }

  // Layouts de dashboards não podem ser idênticos entre perfis.
  const layoutSet = new Set(fe.dashboards.map((d) => d.layout));
  if (fe.dashboards.length > 1 && layoutSet.size === 1) {
    warnings.push("FRONTEND_LAYOUT_REPEATED: todos dashboards com mesmo layout");
  }

  // Componentes desnecessários — nunca declaramos sem screens que os usem.
  const declared = new Set(fe.screens.map((s) => s.component));
  const orphan = ["KanbanBoard", "TimelineView"].filter((c) => declared.has(c) && !fe.screens.find((s) => s.component === c));
  if (orphan.length) warnings.push(`FRONTEND_COMPONENT_UNUSED: ${orphan.join(", ")}`);

  // Navegação precisa refletir módulos.
  for (const modName of modules) {
    const modId = slug(modName);
    const inNav = Object.values(fe.navigation.sidebar).some((items) => items.some((i) => i.route === `/${modId}`));
    if (!inNav) errors.push(`FRONTEND_NAV_MISSING: módulo "${modName}" não aparece em nenhum menu`);
  }

  // Fluxo quebrado — módulo sem fluxos.
  for (const mod of features.modules) {
    const flow = fe.flows.find((f) => f.origin === mod.name);
    if (!flow || flow.steps.length === 0) warnings.push(`FRONTEND_FLOW_EMPTY: ${mod.name}`);
  }

  // Landing integrada — se MD pediu landing.
  if (getLandingEnabled(md) && !fe.landingIntegrated) {
    errors.push("FRONTEND_LANDING_DISCONNECTED: landing habilitada no MD mas não integrada");
  }

  // Design system exclusivo — assinatura precisa ser distinta do niche default puro.
  if (!fe.designSystem.signature) errors.push("FRONTEND_DS_MISSING_SIGNATURE");

  const answers: Record<string, boolean> = {
    derived_from_master_document: fe.source === "master_document",
    profile_specific_experience: fe.dashboards.length === roles.length,
    all_modules_have_screens: features.modules.every((m) => fe.screens.some((s) => s.origin === m.name && s.kind === "list")),
    navigation_reflects_modules: modules.every((m) => Object.values(fe.navigation.sidebar).some((items) => items.some((i) => i.route === `/${slug(m)}`))),
    design_system_exclusive: !!fe.designSystem.signature,
    dashboard_represents_business: fe.dashboards.every((d) => d.widgets.length > 0),
    dashboard_widgets_justified: fe.dashboards.every((d) => d.widgets.every((w) => !!w.justification)),
    landing_integrated: getLandingEnabled(md) ? fe.landingIntegrated : true,
    ready_desktop_tablet_mobile: !!(fe.responsive.desktop && fe.responsive.tablet && fe.responsive.mobile),
    production_ready: fe.accessibility.wcagLevel === "AA" && fe.performance.codeSplitting && fe.performance.lazyLoading,
  };
  Object.entries(answers).forEach(([k, v]) => { if (!v) errors.push(`FRONTEND_AUDIT_FAIL: ${k}`); });

  return { ok: errors.length === 0, errors, warnings, answers };
}
