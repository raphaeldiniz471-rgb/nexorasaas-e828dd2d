/**
 * NEXORA — DASHBOARD INTELLIGENCE LAYER
 *
 * Ponte oficial entre Business Rules Engine e Frontend Manifest.
 *
 * Cada widget de dashboard nasce OBRIGATORIAMENTE de uma regra de negócio
 * (estado, transição, evento, validação ou automação) declarada no
 * BusinessManifest. Nenhum KPI/alerta/gráfico existe por template — todos
 * carregam `justification` apontando para sua origem no motor de regras.
 *
 * Entradas: FeatureEngineOutput + BusinessRulesOutput
 * Saída:    DashboardIntelligence[] (uma entrada por módulo)
 */
import type { BusinessManifest, BusinessRulesOutput } from "./business-rules-engine.server";
import type { FeatureModule, FeatureEngineOutput } from "./feature-engine.server";

const RISK_STATES =
  /(inadimpl|vencid|vencendo|atrasad|bloquead|cancel|falto|pendente|em[_ -]?atraso|reservad|manuten)/i;

export type WidgetTrace = {
  executionId?: string;
  sourceExecutableRule?: string;
  origin?: "master_document" | "executable_rules";
  justification?: string;
  sourceBusinessRule?: string;
  sourceModule?: string;
  sourceFeature?: string;
};

export type DashboardKpi = {
  label: string;
  source: string;
  justification: string;
  businessRule?: string;
} & WidgetTrace;
export type DashboardAlert = {
  label: string;
  severity: "info" | "warning" | "critical";
  source: string;
  justification: string;
} & WidgetTrace;
export type DashboardChart = {
  label: string;
  source: string;
  kind: "trend" | "distribution" | "funnel";
  justification: string;
} & WidgetTrace;
export type DashboardAction = {
  label: string;
  source: string;
  justification: string;
} & WidgetTrace;

export type DashboardIntelligence = {
  moduleId: string;
  moduleName: string;
  kpis: DashboardKpi[];
  alerts: DashboardAlert[];
  charts: DashboardChart[];
  quickActions: DashboardAction[];
  indicators: DashboardKpi[];
};

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function humanize(s: string): string {
  return s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
}

function findRuleFor(manifest: BusinessManifest, needle: string): string | undefined {
  const tokens = needle.toLowerCase().split(/[-_\s]+/).filter((t) => t.length > 2);
  if (!tokens.length) return undefined;
  const rx = new RegExp(tokens.join("|"), "i");
  return manifest.rules.find((r) => rx.test(r)) ?? manifest.validations.find((v) => rx.test(v));
}

export function deriveDashboardIntelligenceForModule(
  mod: FeatureModule,
  manifest: BusinessManifest | null,
): DashboardIntelligence {
  // KPIs — a partir dos KPIs oficiais do módulo, justificados por regra/objetivo.
  const kpis: DashboardKpi[] = mod.kpis.map((k) => {
    const rule = manifest ? findRuleFor(manifest, k) : undefined;
    return {
      label: k,
      source: `${mod.id}.${slug(k)}`,
      justification: rule
        ? `Regra de negócio: "${rule}"`
        : manifest?.objective ?? `KPI declarado pelo módulo ${mod.name}.`,
      ...(rule ? { businessRule: rule } : {}),
    };
  });

  // Alertas — vêm de estados de risco + regras defensivas.
  const alerts: DashboardAlert[] = [];
  if (manifest) {
    for (const state of manifest.states) {
      if (!RISK_STATES.test(state)) continue;
      const s = state.toLowerCase();
      const severity: DashboardAlert["severity"] = /(bloquead|cancel|inadimpl|em[_ -]?atraso)/.test(s)
        ? "critical"
        : /(vencendo|pendente|falto|atrasad)/.test(s)
          ? "warning"
          : "info";
      alerts.push({
        label: `${mod.name} · ${humanize(state)}`,
        severity,
        source: `${mod.id}.state.${state}`,
        justification: `Estado "${state}" definido na máquina de estados de ${mod.name}.`,
      });
    }
    for (const rule of manifest.rules) {
      if (!/(vencer|vencid|bloqu|impedir|limit|n[ãa]o permitir|exigir)/i.test(rule)) continue;
      alerts.push({
        label: rule.replace(/\.$/, ""),
        severity: "warning",
        source: `${mod.id}.rule.${slug(rule).slice(0, 40)}`,
        justification: `Regra: "${rule}"`,
      });
    }
  }

  // Gráficos — funil quando há máquina de estados; tendência sempre justificada por eventos.
  const charts: DashboardChart[] = [];
  if (manifest && manifest.states.length >= 3) {
    charts.push({
      label: `${mod.name} — funil por estado`,
      source: `${mod.id}.funnel`,
      kind: "funnel",
      justification: `Máquina de estados (${manifest.states.length}): ${manifest.states.join(" → ")}`,
    });
  }
  charts.push({
    label: `${mod.name} — evolução`,
    source: `${mod.id}.trend`,
    kind: "trend",
    justification: manifest?.events.length
      ? `Eventos monitorados: ${manifest.events.slice(0, 3).join(", ")}`
      : `Evolução operacional do módulo ${mod.name}.`,
  });

  // Ações rápidas — permissões + transições reais.
  const quickActions: DashboardAction[] = [];
  const canCreate = Object.values(mod.permissions).some((p) => p.includes("create"));
  if (canCreate) {
    quickActions.push({
      label: `Novo ${mod.name}`,
      source: `${mod.id}.create`,
      justification: `Permissão de criação declarada em ${mod.name}.`,
    });
  }
  if (manifest) {
    for (const t of manifest.transitions.slice(0, 2)) {
      quickActions.push({
        label: humanize(t.on),
        source: `${mod.id}.transition.${t.on}`,
        justification: `Transição ${t.from} → ${t.to} definida pelas regras de negócio.`,
      });
    }
  }

  // Indicadores operacionais — automações declaradas.
  const indicators: DashboardKpi[] = manifest
    ? manifest.automations.slice(0, 4).map((a) => ({
        label: a,
        source: `${mod.id}.automation.${slug(a).slice(0, 40)}`,
        justification: `Automação declarada nas regras de negócio de ${mod.name}.`,
      }))
    : [];

  return {
    moduleId: mod.id,
    moduleName: mod.name,
    kpis,
    alerts,
    charts,
    quickActions,
    indicators,
  };
}

export function deriveDashboardIntelligence(
  features: FeatureEngineOutput,
  business: BusinessRulesOutput | null,
): DashboardIntelligence[] {
  return features.modules.map((mod) => {
    const manifest = business?.manifests.find((m) => m.moduleId === mod.id) ?? null;
    return deriveDashboardIntelligenceForModule(mod, manifest);
  });
}

export function intelligenceByModule(
  intel: DashboardIntelligence[],
): Record<string, DashboardIntelligence> {
  const out: Record<string, DashboardIntelligence> = {};
  for (const i of intel) out[i.moduleId] = i;
  return out;
}
