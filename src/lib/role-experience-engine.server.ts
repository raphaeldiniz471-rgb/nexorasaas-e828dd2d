/**
 * NEXORA — ROLE EXPERIENCE MANIFEST ENGINE.
 *
 * Transforma cada perfil descoberto no Documento Mestre em uma
 * experiência INDEPENDENTE (dashboard, navegação, menus, páginas, KPIs,
 * widgets, ações, atalhos, fluxos, onboarding, empty states, notificações,
 * ajuda contextual, jornada e layout). Nenhuma decisão é compartilhada
 * entre perfis: cada `RoleExperienceManifest` é construído do zero, com
 * rastreabilidade completa (`origin`, `justification`, `sourceModule`,
 * `sourceRule`, `sourceFeature`, `traceability`).
 *
 * Entradas: MasterDocument + FeatureEngineOutput + BusinessRulesOutput
 *           + DashboardIntelligence + FrontendManifest.
 * Saída:    RoleExperienceManifest[] (1 por perfil descoberto no MD).
 *
 * Regras obrigatórias:
 *   - Nunca assumir perfis fixos (Admin/User/Owner). Sempre derivar do MD.
 *   - Nunca depender do nicho, templates ou listas hardcoded.
 *   - Cada item precisa apontar para sua origem (regra, feature, módulo).
 *   - Auditoria bloqueia entregas com manifests duplicados/compartilhados.
 */
import type { MasterDocument } from "./master-document.server";
import type { FeatureEngineOutput, FeatureModule } from "./feature-engine.server";
import type { BusinessRulesOutput, BusinessManifest } from "./business-rules-engine.server";
import type { FrontendManifest, FrontendDashboardManifest, FrontendNavItem, FrontendScreen } from "./frontend-engine.server";
import {
  deriveDashboardIntelligence,
  intelligenceByModule,
  type DashboardIntelligence,
} from "./dashboard-intelligence.server";
import { getRoles, getName, getNiche } from "./master-document-accessors";
import { classifyRole, type CrudPermission } from "./role-module-authority.server";
import {
  deriveCapabilities,
  quickActionsForModule,
  classifyQuickAction,
  classifyKpi,
  kpiAllowed,
  widgetAllowed,
  navIntentLabel,
  dominantVerb,
  hasAll,
  type ExperienceVerb,
  type QuickActionCategory,
} from "./role-capability-matrix.server";
import {
  buildRoleHomeBlueprint,
  buildRoleHomeBlocks,
  ensureUniqueHomeSlugs,
  auditRoleHomeIsolation,
  RoleHomeIsolationError,
  type RoleHome,
  type RoleHomeBlueprint,
} from "./role-home-engine.server";

// ─── Tipos ──────────────────────────────────────────────────────────────
export type RoleExperienceTrace = {
  origin: string;
  justification: string;
  sourceModule?: string;
  sourceRule?: string;
  sourceFeature?: string;
  traceability: string[];
};

export type RoleExperienceItem<T extends Record<string, unknown> = Record<string, unknown>> =
  T & RoleExperienceTrace;

/** Classificação formal da origem do perfil materializado. */
export type RoleClassification = "declared" | "system" | "platform" | "generated";

export type RoleExperienceManifest = {
  role: string;
  slug: string;
  signature: string;
  /** Origem do perfil: declarado no MD ou materializado pela plataforma. */
  classification: RoleClassification;
  dashboard: FrontendDashboardManifest & RoleExperienceTrace;
  navigation: RoleExperienceItem<{ label: string; route: string; icon: string }>[];
  menus: RoleExperienceItem<{ group: string; items: string[] }>[];
  pages: RoleExperienceItem<{ route: string; title: string; kind: FrontendScreen["kind"]; component: string }>[];
  kpis: RoleExperienceItem<{ label: string; source: string; severity?: string }>[];
  widgets: RoleExperienceItem<{ kind: string; source: string; label?: string; span: number }>[];
  quickActions: RoleExperienceItem<{ label: string; category: QuickActionCategory; requiredVerbs: ExperienceVerb[] }>[];
  /** Cards do dashboard com permissão mínima, público, objetivo e prioridade. */
  cards: RoleExperienceItem<{
    id: string;
    title: string;
    objective: string;
    audience: string;
    priority: number;
    requiredVerbs: ExperienceVerb[];
  }>[];
  /** Home interna exclusiva do perfil (missão operacional do papel). */
  home: RoleExperienceItem<RoleHome>;
  shortcuts: RoleExperienceItem<{ route: string }>[];
  flows: RoleExperienceItem<{ name: string; steps: string[] }>[];
  onboarding: RoleExperienceItem<{ steps: string[] }>;
  emptyStates: RoleExperienceItem<{ scope: string; message: string }>[];
  notifications: RoleExperienceItem<{ event: string; channel: string }>[];
  contextualHelp: RoleExperienceItem<{ scope: string; hint: string }>[];
  journey: RoleExperienceItem<{ step: string }>[];
  layout: RoleExperienceItem<{ shell: string; density: string }>;
};


export type RoleExperienceAudit = {
  ok: boolean;
  score: number;
  findings: Array<{
    role?: string;
    id: string;
    severity: "critical" | "high" | "medium" | "low";
    message: string;
  }>;
  recommendations: string[];
};

// ─── Utils ──────────────────────────────────────────────────────────────
const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

function trace(input: Partial<RoleExperienceTrace> & { origin: string; justification: string }): RoleExperienceTrace {
  return {
    origin: input.origin,
    justification: input.justification,
    sourceModule: input.sourceModule,
    sourceRule: input.sourceRule,
    sourceFeature: input.sourceFeature,
    traceability: input.traceability ?? [],
  };
}

/** Permissões reais do perfil no módulo (case-insensitive, sem fantasmas). */
function permsForRole(mod: FeatureModule, role: string): string[] {
  const key = Object.keys(mod.permissions).find((r) => r.toLowerCase() === role.toLowerCase());
  if (!key) return [];
  const list = mod.permissions[key];
  return Array.isArray(list) ? list.filter((p) => typeof p === "string" && p.trim().length > 0) : [];
}

/**
 * Só há acesso quando existe o módulo, existe a lista de permissões,
 * ela não está vazia e contém ao menos uma permissão válida.
 */
const VALID_PERMS = new Set(["read", "create", "update", "delete", "approve"]);
function roleHasModule(mod: FeatureModule, role: string): boolean {
  const perms = permsForRole(mod, role);
  return perms.length > 0 && perms.some((p) => VALID_PERMS.has(p));
}

// ─── Builder individual por perfil ──────────────────────────────────────
function buildForRole(
  role: string,
  md: MasterDocument,
  features: FeatureEngineOutput,
  business: BusinessRulesOutput | null,
  intelById: Record<string, DashboardIntelligence>,
  fe: FrontendManifest,
  seed: number,
  blueprint: RoleHomeBlueprint,
): RoleExperienceManifest {
  const roleSlug = slug(role) || "role";
  const authority = classifyRole(role).authority;
  const modsForRole = features.modules.filter((m) => roleHasModule(m, role));

  const layoutPool = ["sidebar-fixed", "sidebar-collapsible", "command-center", "split-view", "hero-metrics", "kanban-first", "analytics-first", "timeline"];
  const densityPool = ["cozy", "dense", "spacious"];
  const layoutIdx = (seed + roleSlug.length) % layoutPool.length;
  const densityIdx = (seed + roleSlug.charCodeAt(0)) % densityPool.length;

  // Dashboard próprio (nunca reaproveitado do FrontendManifest).
  const widgets: RoleExperienceManifest["widgets"] = [];
  const kpis: RoleExperienceManifest["kpis"] = [];
  const quickActions: RoleExperienceManifest["quickActions"] = [];
  const cards: RoleExperienceManifest["cards"] = [];
  const shortcuts: RoleExperienceManifest["shortcuts"] = [];
  const flows: RoleExperienceManifest["flows"] = [];
  const emptyStates: RoleExperienceManifest["emptyStates"] = [];
  const notifications: RoleExperienceManifest["notifications"] = [];
  const contextualHelp: RoleExperienceManifest["contextualHelp"] = [];
  const menus: RoleExperienceManifest["menus"] = [];
  const navigation: RoleExperienceManifest["navigation"] = [];
  const pages: RoleExperienceManifest["pages"] = [];
  const dashboardAlerts: FrontendDashboardManifest["alerts"] = [];
  const dashboardIndicators: FrontendDashboardManifest["indicators"] = [];
  const dashboardQuickActions = new Set<string>();
  /** Capacidades agregadas do perfil (união dos verbos por módulo). */
  const roleCaps = new Set<ExperienceVerb>();

  // Home interna exclusiva do perfil — missão operacional, nunca módulos.
  const home: RoleExperienceManifest["home"] = {
    ...blueprint,
    cards: [],
    widgets: [],
    kpis: [],
    shortcuts: [],
    notifications: [],
    ...buildRoleHomeBlocks({ role, blueprint, verbs: [], modules: [] }),
    ...trace({
      origin: "role_experience_engine",
      justification: `Home do perfil ${role} derivada da missão operacional (${blueprint.objective}) — autoridade "${authority}".`,
      traceability: [
        "master_document.users.profiles",
        `role=${role}`,
        `authority=${authority}`,
        `mission=${blueprint.slug}`,
        `panel=${blueprint.panel}`,
      ],
    }),
  };

  navigation.push({
    label: home.title,
    route: home.route,
    icon: "layout-dashboard",
    ...trace({
      origin: "role_experience_engine",
      justification: `Ponto de entrada exclusivo do perfil ${role}: ${blueprint.title} — ${blueprint.objective}`,
      traceability: ["master_document.users.profiles", `role=${role}`, `authority=${authority}`],
    }),
  });

  pages.push({
    route: home.route,
    title: home.title,
    kind: "view",
    component: `Home${blueprint.title.replace(/[^A-Za-zÀ-ú]/g, "")}`,
    ...trace({
      origin: "role_experience_engine",
      justification: home.justification,
      traceability: home.traceability,
    }),
  });


  for (const mod of modsForRole) {
    const perms = permsForRole(mod, role) as CrudPermission[];
    const caps = deriveCapabilities(perms, authority);
    for (const c of caps) roleCaps.add(c);
    const verbs = Array.from(caps).sort();
    const di = intelById[mod.id];
    const manifest: BusinessManifest | undefined = business?.manifests.find((m) => m.moduleId === mod.id);
    const modTrace: RoleExperienceTrace = trace({
      origin: "feature_engine",
      justification: `Módulo "${mod.name}" liberado a ${role} com os verbos ${verbs.join(", ")}.`,
      sourceModule: mod.id,
      sourceFeature: mod.name,
      traceability: [
        `master_document.features.modules[${mod.name}]`,
        `permissions.${role}=${perms.join("|")}`,
        `verbs=${verbs.join("|")}`,
      ],
    });

    // Navegação orientada ao verbo dominante (nunca só ao módulo).
    navigation.push({
      label: navIntentLabel(mod.name, caps),
      route: `/${roleSlug}/${mod.id}`,
      icon: "circle-dot",
      ...trace({
        ...modTrace,
        justification: `Navegação de ${mod.name} para ${role} derivada do verbo dominante "${dominantVerb(caps)}".`,
      }),
    });

    // Telas do módulo filtradas pelos verbos reais do perfil.
    const screenVerbs: Record<string, ExperienceVerb[]> = {
      create: ["create"],
      edit: ["update"],
      audit: ["manage"],
      export: ["export"],
      import: ["import"],
      history: ["read"],
      detail: ["read"],
      list: ["read"],
      filter: ["read"],
      view: ["read"],
    };
    const scopedScreens = fe.screens.filter(
      (s) =>
        s.origin === mod.name &&
        s.visibleTo.some((v) => v.toLowerCase() === role.toLowerCase()) &&
        hasAll(caps, screenVerbs[s.kind] ?? ["read"]),
    );
    if (scopedScreens.length) {
      menus.push({
        group: `${navIntentLabel(mod.name, caps)}`,
        items: scopedScreens.map((s) => s.title),
        ...trace({
          ...modTrace,
          justification: `Menu de ${mod.name} para ${role} com ${scopedScreens.length} tela(s) compatível(is) com os verbos ${verbs.join(", ")}.`,
        }),
      });
    }

    // Páginas próprias (não reaproveitar screens de outro role).
    for (const s of scopedScreens) {
      pages.push({
        route: s.route.replace(/^\//, `/${roleSlug}/`),
        title: s.title,
        kind: s.kind,
        component: s.component,
        ...trace({
          ...modTrace,
          justification: `Tela "${s.title}" (${s.kind}) de ${mod.name} habilitada para ${role} pelos verbos ${(screenVerbs[s.kind] ?? ["read"]).join(", ")}.`,
        }),
      });
    }

    // KPIs — somente os relevantes aos verbos do perfil.
    if (di) {
      for (const k of di.kpis) {
        const cls = classifyKpi(`${k.label} ${k.source}`);
        if (!kpiAllowed(`${k.label} ${k.source}`, caps)) continue;
        const kpiTrace = trace({
          origin: k.businessRule ? "business_rules" : "feature_engine",
          justification: `${k.justification} — KPI ${cls.tier} exige ${cls.requiredVerbs.join(", ")}, presentes em ${role}.`,
          sourceModule: mod.id,
          sourceRule: k.businessRule,
          sourceFeature: mod.name,
          traceability: [`module=${mod.id}`, `kpi=${k.source}`, `tier=${cls.tier}`, `verbs=${cls.requiredVerbs.join("|")}`],
        });
        kpis.push({ label: k.label, source: k.source, ...kpiTrace });
        if (widgetAllowed("kpi", caps)) {
          widgets.push({ kind: "kpi", source: k.source, label: k.label, span: 3, ...kpiTrace });
        }
        cards.push({
          id: `${mod.id}.${slug(k.label)}`,
          title: k.label,
          objective: `Acompanhar ${k.label.toLowerCase()} no escopo de ${mod.name}.`,
          audience: `${role} (${authority})`,
          priority: cls.tier === "financeiro" ? 1 : cls.tier === "gestao" ? 2 : cls.tier === "operacao" ? 3 : 4,
          requiredVerbs: cls.requiredVerbs,
          ...kpiTrace,
        });
      }

      const trend = di.charts.find((c) => c.kind === "trend");
      if (trend && widgetAllowed("trend", caps)) {
        widgets.push({
          kind: "chart",
          source: trend.source,
          label: trend.label,
          span: 6,
          ...trace({
            origin: "business_rules",
            justification: `${trend.justification} — tendência exige verbo "manage".`,
            sourceModule: mod.id,
            sourceFeature: mod.name,
            traceability: [`role=${role}`, `module=${mod.id}`, `widget=trend`, `verbs=manage`],
          }),
        });
      }
      const funnel = di.charts.find((c) => c.kind === "funnel");
      if (funnel && widgetAllowed("funnel", caps)) {
        widgets.push({
          kind: "chart",
          source: funnel.source,
          label: funnel.label,
          span: 6,
          ...trace({
            origin: "business_rules",
            justification: `${funnel.justification} — funil exige verbo "finance".`,
            sourceModule: mod.id,
            sourceFeature: mod.name,
            traceability: [`role=${role}`, `module=${mod.id}`, `widget=funnel`, `verbs=finance`],
          }),
        });
      }
      if (caps.has("approve") && widgetAllowed("approvals", caps)) {
        widgets.push({
          kind: "approvals",
          source: `${mod.id}.pending`,
          label: `Pendências de ${mod.name}`,
          span: 6,
          ...trace({
            ...modTrace,
            origin: "role_experience_engine",
            justification: `${role} possui o verbo "approve" em ${mod.name} — fila de aprovação exclusiva.`,
          }),
        });
      }
      if (!caps.has("manage") && !caps.has("finance") && caps.has("read")) {
        widgets.push({
          kind: "list",
          source: `${mod.id}.mine`,
          label: `Meus registros — ${mod.name}`,
          span: 6,
          ...trace({
            ...modTrace,
            origin: "role_experience_engine",
            justification: `${role} só possui leitura em ${mod.name}: recebe recorte pessoal, nunca visão agregada.`,
          }),
        });
      }

      // Alertas/indicadores agregados só para quem gere ou aprova.
      if (caps.has("manage") || caps.has("approve") || caps.has("finance")) {
        for (const a of di.alerts) {
          dashboardAlerts.push({ label: a.label, severity: a.severity, source: a.source, justification: a.justification });
        }
        for (const ind of di.indicators) {
          dashboardIndicators.push({ label: ind.label, source: ind.source, justification: ind.justification });
        }
      }

      // Quick actions herdadas — só sobrevivem se o perfil tiver os verbos.
      for (const qa of di.quickActions) {
        const spec = classifyQuickAction(qa.label);
        if (!hasAll(caps, spec.requiredVerbs)) continue;
        dashboardQuickActions.add(spec.label);
        quickActions.push({
          label: spec.label,
          category: spec.category,
          requiredVerbs: spec.requiredVerbs,
          ...trace({
            origin: "business_rules",
            justification: `${qa.justification} — categoria "${spec.category}" exige ${spec.requiredVerbs.join(", ")}.`,
            sourceModule: mod.id,
            sourceFeature: mod.name,
            traceability: [`role=${role}`, `module=${mod.id}`, `quickAction=${qa.source}`, `category=${spec.category}`],
          }),
        });
      }
    }

    // Quick actions canônicas por categoria, derivadas apenas dos verbos.
    for (const spec of quickActionsForModule(mod.name, caps)) {
      if (quickActions.some((q) => q.label === spec.label)) continue;
      dashboardQuickActions.add(spec.label);
      quickActions.push({
        label: spec.label,
        category: spec.category,
        requiredVerbs: spec.requiredVerbs,
        ...trace({
          ...modTrace,
          origin: "role_experience_engine",
          justification: `Ação "${spec.label}" (${spec.category}) habilitada porque ${role} possui ${spec.requiredVerbs.join(", ")} em ${mod.name}.`,
        }),
      });
    }


    // Atalhos — apenas para módulos com leitura.
    if (perms.includes("read")) {
      shortcuts.push({
        route: `/${roleSlug}/${mod.id}`,
        ...trace({
          ...modTrace,
          justification: `Atalho para ${mod.name} — perfil ${role} possui leitura.`,
        }),
      });
    }

    // Fluxos derivados de events/flows do módulo.
    const steps = (manifest?.events.length ? manifest.events : mod.flows).slice(0, 6);
    if (steps.length) {
      flows.push({
        name: `Fluxo ${mod.name} — ${role}`,
        steps,
        ...trace({
          origin: manifest ? "business_rules" : "feature_engine",
          justification: manifest
            ? `Eventos declarados nas regras de negócio de ${mod.name}.`
            : `Fluxo operacional declarado no Feature Engine de ${mod.name}.`,
          sourceModule: mod.id,
          sourceFeature: mod.name,
          traceability: [`role=${role}`, `module=${mod.id}`, `flow`],
        }),
      });
    }

    // Empty state, contextual help, notifications — sempre justificados.
    emptyStates.push({
      scope: `/${roleSlug}/${mod.id}`,
      message: `Nenhum registro de ${mod.name} disponível para ${role}. Comece criando o primeiro.`,
      ...trace({
        ...modTrace,
        justification: `Empty state derivado da permissão de ${role} em ${mod.name}.`,
      }),
    });
    contextualHelp.push({
      scope: `/${roleSlug}/${mod.id}`,
      hint: `Este módulo cuida de ${mod.name}. Permissões: ${perms.join(", ") || "leitura"}.`,
      ...trace({
        ...modTrace,
        justification: `Ajuda contextual gerada a partir das permissões declaradas de ${role}.`,
      }),
    });
    if (manifest?.events.length) {
      for (const ev of manifest.events.slice(0, 2)) {
        notifications.push({
          event: ev,
          channel: "in-app",
          ...trace({
            origin: "business_rules",
            justification: `Notificar ${role} quando "${ev}" ocorrer em ${mod.name}.`,
            sourceModule: mod.id,
            sourceFeature: mod.name,
            sourceRule: ev,
            traceability: [`role=${role}`, `module=${mod.id}`, `event=${ev}`],
          }),
        });
      }
    }
  }

  const roleVerbs = Array.from(roleCaps).sort();
  const dominant = dominantVerb(roleCaps);

  // Onboarding — derivado dos verbos reais, não dos módulos.
  const onboardingSteps = [
    `Conheça sua ${blueprint.title.toLowerCase()}: ${blueprint.objective}`,
    ...quickActions.slice(0, 3).map((q) => `${q.label} (${q.category})`),
    roleCaps.has("configure")
      ? "Defina parâmetros e integrações do sistema"
      : "Ajuste suas notificações pessoais",
  ];
  const onboarding: RoleExperienceManifest["onboarding"] = {
    steps: onboardingSteps,
    ...trace({
      origin: "role_experience_engine",
      justification: `Onboarding do perfil ${role} construído a partir dos verbos ${roleVerbs.join(", ") || "nenhum"}.`,
      traceability: [`role=${role}`, `authority=${authority}`, `verbs=${roleVerbs.join("|")}`],
    }),
  };

  const journey: RoleExperienceManifest["journey"] = [
    { step: `Login como ${role}`, ...trace({ origin: "master_document", justification: `Perfil ${role} declarado em users.profiles.`, traceability: [`role=${role}`] }) },
    {
      step: `Abrir ${blueprint.title} — ${blueprint.ctaPrimary}`,
      ...trace({
        origin: "role_experience_engine",
        justification: `Home de autoridade "${authority}" exclusiva de ${role}.`,
        traceability: [`role=${role}`, `authority=${authority}`],
      }),
    },
    ...modsForRole.slice(0, 3).map((m) => {
      const mCaps = deriveCapabilities(permsForRole(m, role) as CrudPermission[], authority);
      return {
        step: `${navIntentLabel(m.name, mCaps)} (${dominantVerb(mCaps)})`,
        ...trace({
          origin: "feature_engine",
          justification: `Ação principal de ${role} em ${m.name} definida pelo verbo "${dominantVerb(mCaps)}".`,
          sourceModule: m.id,
          sourceFeature: m.name,
          traceability: [`role=${role}`, `module=${m.id}`, `verbs=${Array.from(mCaps).sort().join("|")}`],
        }),
      };
    }),
  ];

  const layout: RoleExperienceManifest["layout"] = {
    shell: layoutPool[layoutIdx],
    density: densityPool[densityIdx],
    ...trace({
      origin: "role_experience_engine",
      justification: `Layout escolhido deterministicamente para o perfil ${role} (nenhum outro perfil reutiliza a mesma combinação sem justificativa).`,
      traceability: [`role=${role}`, `layoutSeed=${seed}`, `dominantVerb=${dominant}`],
    }),
  };

  const dashboard: RoleExperienceManifest["dashboard"] = {
    role,
    layout: layout.shell,
    widgets: widgets.map((w) => ({ kind: w.kind, source: w.source, span: w.span, label: w.label, justification: w.justification })),
    alerts: dashboardAlerts.slice(0, 8),
    indicators: dashboardIndicators.slice(0, 8),
    quickActions: Array.from(dashboardQuickActions).slice(0, 6),
    shortcuts: shortcuts.slice(0, 6).map((s) => s.route),
    origin: "master_document",
    justification: `Dashboard de ${role} construído a partir dos verbos ${roleVerbs.join(", ") || "nenhum"} em ${modsForRole.length} módulo(s); cards incompatíveis foram removidos.`,
    traceability: [`role=${role}`, `authority=${authority}`, `verbs=${roleVerbs.join("|")}`, `modules=${modsForRole.map((m) => m.id).join(",")}`],
    sourceModule: undefined,
    sourceRule: undefined,
    sourceFeature: undefined,
  };

  // Composição dinâmica da Home: só o que o perfil pode ver/fazer.
  home.cards = cards.slice(0, 4).map((c) => ({ id: c.id, title: c.title, objective: c.objective, priority: c.priority }));
  home.widgets = widgets.slice(0, 4).map((w) => ({ kind: w.kind, source: w.source, label: w.label }));
  home.kpis = kpis.slice(0, 4).map((k) => ({ label: k.label, source: k.source }));
  home.shortcuts = shortcuts.slice(0, 4).map((s) => s.route);
  home.notifications = notifications.slice(0, 4).map((n) => n.event);
  Object.assign(
    home,
    buildRoleHomeBlocks({ role, blueprint, verbs: roleVerbs as ExperienceVerb[], modules: modsForRole.map((m) => m.name) }),
  );

  const signature = hash([
    role,
    authority,
    roleVerbs.join(","),
    modsForRole.map((m) => m.id).join(","),
    layout.shell,
    home.slug,
    home.panel,
    quickActions.map((q) => q.category).sort().join(","),
    cards.map((c) => c.id).join(","),
    widgets.length,
    kpis.length,
    flows.length,
    getName(md),
  ].join("|"));

  return {
    role,
    slug: roleSlug,
    signature,
    classification: "declared" as RoleClassification,
    dashboard,
    navigation,
    menus,
    pages,
    kpis,
    widgets,
    quickActions,
    cards: cards.sort((a, b) => a.priority - b.priority),
    home,
    shortcuts,
    flows,
    onboarding,
    emptyStates,
    notifications,
    contextualHelp,
    journey,
    layout,
  };

}

// ─── API pública ────────────────────────────────────────────────────────
export function buildRoleExperienceManifests(
  md: MasterDocument,
  features: FeatureEngineOutput,
  business: BusinessRulesOutput | null,
  fe: FrontendManifest,
): RoleExperienceManifest[] {
  const declared = getRoles(md).filter((r) => r && r.trim().length > 0);
  if (!declared.length) return [];
  // C1.3 — perfis-base de identidade SaaS sempre materializados (owner/admin).
  // Perfis-base só são materializados quando NENHUM perfil declarado já
  // exerce essa autoridade — evita duplicar experiências equivalentes.
  const hasGovernance = declared.some((r) => classifyRole(r).authority === "governance");
  const SAAS_BASE_ROLES = hasGovernance ? [] : ["owner", "admin"];
  const roles = [
    ...declared,
    ...SAAS_BASE_ROLES.filter((b) => !declared.some((r) => r.trim().toLowerCase() === b)),
  ];

  const intel = deriveDashboardIntelligence(features, business);
  const intelById = intelligenceByModule(intel);
  const seedBase = parseInt(hash(getName(md) + "|" + getNiche(md)).slice(0, 6), 16) || 1;
  const businessName = getName(md);
  const niche = getNiche(md);
  const entries = ensureUniqueHomeSlugs(
    roles.map((role) => {
      const roleSlug = slug(role) || "role";
      const authority = classifyRole(role).authority;
      return {
        role,
        roleSlug,
        blueprint: buildRoleHomeBlueprint({ role, roleSlug, authority, businessName, niche }),
      };
    }),
  );

  const declaredKeys = new Set(declared.map((r) => r.trim().toLowerCase()));
  const manifests = entries.map((e, idx) => {
    const m = buildForRole(e.role, md, features, business, intelById, fe, seedBase + idx, e.blueprint);
    m.classification = declaredKeys.has(e.role.trim().toLowerCase()) ? "declared" : "system";
    return m;
  });

  // Auditoria interna bloqueante — antes da auditoria de isolamento final.
  const problems = auditRoleHomeIsolation(manifests);
  if (problems.length) throw new RoleHomeIsolationError(problems);

  return manifests;
}

// ─── Auditoria bloqueante ───────────────────────────────────────────────
export function auditRoleExperienceManifests(
  manifests: RoleExperienceManifest[],
  md: MasterDocument,
): RoleExperienceAudit {
  const findings: RoleExperienceAudit["findings"] = [];
  const recommendations: string[] = [];
  const declaredRoles = getRoles(md).filter((r) => r && r.trim().length > 0);
  const norm = (s: string) => s.trim().toLowerCase();
  const declaredKeys = new Set(declaredRoles.map(norm));
  const PLATFORM_ROLES = new Set(["owner", "admin"]);

  // 1 — contrato de identidade: todo perfil declarado tem exatamente 1 manifesto
  const byRole = new Map<string, RoleExperienceManifest[]>();
  for (const m of manifests) {
    const arr = byRole.get(norm(m.role)) ?? [];
    arr.push(m);
    byRole.set(norm(m.role), arr);
  }
  for (const role of declaredRoles) {
    const found = byRole.get(norm(role)) ?? [];
    if (!found.length) {
      findings.push({
        role,
        id: "ROLE_EXPERIENCE_MISSING",
        severity: "critical",
        message: `Perfil "${role}" declarado no MD sem RoleExperienceManifest.`,
      });
    } else if (found.length > 1) {
      findings.push({
        role,
        id: "ROLE_EXPERIENCE_DUPLICATE_MANIFEST",
        severity: "critical",
        message: `Perfil "${role}" possui ${found.length} manifestos. Deve existir exatamente um.`,
      });
    } else if (found[0].classification !== "declared") {
      findings.push({
        role,
        id: "ROLE_EXPERIENCE_DECLARED_MISCLASSIFIED",
        severity: "critical",
        message: `Perfil declarado "${role}" foi classificado como "${found[0].classification}".`,
      });
    }
  }
  // 1.1 — manifestos internos: válidos, identificados e nunca substituindo declarados
  for (const [key, group] of byRole) {
    if (declaredKeys.has(key)) continue;
    if (group.length > 1) {
      findings.push({
        role: group[0].role,
        id: "ROLE_EXPERIENCE_DUPLICATE_MANIFEST",
        severity: "critical",
        message: `Perfil interno "${group[0].role}" possui manifestos duplicados.`,
      });
    }
    for (const m of group) {
      if (m.classification === "declared") {
        findings.push({
          role: m.role,
          id: "ROLE_EXPERIENCE_ORPHAN_MANIFEST",
          severity: "critical",
          message: `Manifesto "${m.role}" marcado como declarado, mas não existe no Documento Mestre.`,
        });
      } else if (!PLATFORM_ROLES.has(key) && m.classification === "system") {
        findings.push({
          role: m.role,
          id: "ROLE_EXPERIENCE_INTERNAL_INVALID",
          severity: "high",
          message: `Manifesto interno "${m.role}" não corresponde a nenhum perfil-base da plataforma (owner/admin).`,
        });
      }
    }
  }


  // 2 — signatures únicas (nenhum manifesto duplicado)
  const bySig = new Map<string, string[]>();
  for (const m of manifests) {
    const arr = bySig.get(m.signature) ?? [];
    arr.push(m.role);
    bySig.set(m.signature, arr);
  }
  for (const [sig, roles] of bySig) {
    if (roles.length > 1) {
      findings.push({
        id: "ROLE_EXPERIENCE_DUPLICATE_SIGNATURE",
        severity: "critical",
        message: `Perfis ${roles.join(", ")} compartilham a mesma assinatura (${sig}). Cada experiência precisa ser exclusiva.`,
      });
      recommendations.push(`Reconstruir dashboards/navegação de ${roles.join(", ")} a partir dos módulos e regras próprias.`);
    }
  }

  // 3 — nenhum manifesto pode reutilizar navegação/dashboard de outro
  for (let i = 0; i < manifests.length; i++) {
    for (let j = i + 1; j < manifests.length; j++) {
      const a = manifests[i];
      const b = manifests[j];
      const aRoutes = new Set(a.navigation.map((n) => n.route));
      const bRoutes = new Set(b.navigation.map((n) => n.route));
      if (aRoutes.size && bRoutes.size && [...aRoutes].every((r) => bRoutes.has(r)) && aRoutes.size === bRoutes.size) {
        findings.push({
          id: "ROLE_EXPERIENCE_SHARED_NAVIGATION",
          severity: "high",
          message: `Perfis ${a.role} e ${b.role} possuem navegação idêntica.`,
        });
      }
    }
  }

  // 4 — rastreabilidade obrigatória em cada item
  for (const m of manifests) {
    const groups: Array<[string, RoleExperienceTrace[]]> = [
      ["navigation", m.navigation],
      ["menus", m.menus],
      ["pages", m.pages],
      ["kpis", m.kpis],
      ["widgets", m.widgets],
      ["quickActions", m.quickActions],
      ["shortcuts", m.shortcuts],
      ["flows", m.flows],
      ["emptyStates", m.emptyStates],
      ["notifications", m.notifications],
      ["contextualHelp", m.contextualHelp],
      ["journey", m.journey],
    ];
    for (const [group, items] of groups) {
      for (const it of items) {
        if (!it.origin || !it.justification) {
          findings.push({
            role: m.role,
            id: "ROLE_EXPERIENCE_MISSING_TRACE",
            severity: "high",
            message: `Item em ${group} do perfil ${m.role} sem origin/justification.`,
          });
          break;
        }
      }
    }
    if (!m.dashboard.justification || !m.dashboard.origin) {
      findings.push({
        role: m.role,
        id: "ROLE_EXPERIENCE_DASHBOARD_NO_TRACE",
        severity: "critical",
        message: `Dashboard do perfil ${m.role} sem rastreabilidade.`,
      });
    }
    if (!m.onboarding.justification) {
      findings.push({
        role: m.role,
        id: "ROLE_EXPERIENCE_ONBOARDING_NO_TRACE",
        severity: "medium",
        message: `Onboarding do perfil ${m.role} sem justificativa.`,
      });
    }
  }

  // 4.1 — coerência verbo↔experiência (camada de autoridade)
  for (const m of manifests) {
    for (const q of m.quickActions) {
      if (!q.category || !q.requiredVerbs?.length) {
        findings.push({
          role: m.role,
          id: "ROLE_EXPERIENCE_ACTION_WITHOUT_VERBS",
          severity: "critical",
          message: `Quick action "${q.label}" do perfil ${m.role} não declara categoria/verbos exigidos.`,
        });
        break;
      }
    }
    for (const c of m.cards) {
      if (!c.requiredVerbs?.length || !c.objective || !c.audience) {
        findings.push({
          role: m.role,
          id: "ROLE_EXPERIENCE_CARD_WITHOUT_CONTRACT",
          severity: "high",
          message: `Card "${c.title}" do perfil ${m.role} sem verbos mínimos, objetivo ou público declarado.`,
        });
        break;
      }
    }
    if (!m.home?.route || !m.home.intent) {
      findings.push({
        role: m.role,
        id: "ROLE_EXPERIENCE_HOME_MISSING",
        severity: "critical",
        message: `Perfil ${m.role} sem Home interna própria.`,
      });
    }
  }
  const homeRoutes = new Map<string, string[]>();
  for (const m of manifests) {
    const key = (m.home?.route ?? "").replace(new RegExp(`^/${m.slug}/`), "/");
    const arr = homeRoutes.get(key) ?? [];
    arr.push(m.role);
    homeRoutes.set(key, arr);
  }
  for (const [route, roles] of homeRoutes) {
    if (roles.length > 1) {
      findings.push({
        id: "ROLE_EXPERIENCE_SHARED_HOME",
        severity: "high",
        message: `Perfis ${roles.join(", ")} reutilizam a mesma Home interna (${route}).`,
      });
    }
  }

  // 5 — scoring
  const totalChecks = Math.max(1, declaredRoles.length * 5);
  const critical = findings.filter((f) => f.severity === "critical").length;
  const high = findings.filter((f) => f.severity === "high").length;
  const penalty = critical * 25 + high * 12 + findings.filter((f) => f.severity === "medium").length * 5;
  const score = Math.max(0, Math.min(100, 100 - Math.round((penalty / totalChecks) * 5)));
  const declaredCovered = declaredRoles.every((r) => (byRole.get(norm(r)) ?? []).length === 1);
  const ok = critical === 0 && high === 0 && declaredCovered;

  if (!ok && !recommendations.length) {
    recommendations.push("Rebuildar RoleExperienceManifest para cada perfil crítico apontado.");
  }

  return { ok, score, findings, recommendations };
}

export const RoleExperienceEngine = {
  build: buildRoleExperienceManifests,
  audit: auditRoleExperienceManifests,
};
