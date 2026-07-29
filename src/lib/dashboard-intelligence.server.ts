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
import type { ProjectedBusinessRulesOutput, ManifestTraceIndex, RuleTraceEntry } from "./executable-rule-projections.server";

import type { FeatureModule, FeatureEngineOutput } from "./feature-engine.server";
import { kpiVerbTag } from "./feature-kpi-semantics.server";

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

function traceOf(entry: RuleTraceEntry | undefined, mid: string): WidgetTrace {
  if (!entry) return { origin: "master_document", sourceModule: mid };
  return {
    executionId: entry.executionId,
    sourceExecutableRule: entry.ruleId,
    sourceBusinessRule: entry.sourceBusinessRule,
    justification: entry.justification,
    origin: "executable_rules",
    sourceModule: mid,
  };
}

export function deriveDashboardIntelligenceForModule(
  mod: FeatureModule,
  manifest: BusinessManifest | null,
  trace?: ManifestTraceIndex | null,
): DashboardIntelligence {
  // KPIs — a partir dos KPIs oficiais do módulo, justificados por regra/objetivo.
  const specByLabel = new Map((mod.kpiSpecs ?? []).map((s) => [s.label, s]));
  const kpis: DashboardKpi[] = mod.kpis.map((k) => {
    const spec = specByLabel.get(k);
    const rule = manifest ? findRuleFor(manifest, k) : undefined;
    const t = rule && trace?.policies[rule] ? traceOf(trace.policies[rule], mod.id) : { origin: "master_document" as const, sourceModule: mod.id };
    return {
      label: k,
      source: `${mod.id}.${slug(k)}${spec ? kpiVerbTag(spec.requiredVerbs, spec.deniedVerbs) : ""}`,
      justification: t.justification ?? (rule
        ? `Regra de negócio: "${rule}"`
        : manifest?.objective ?? `KPI declarado pelo módulo ${mod.name}.`),
      ...(rule ? { businessRule: rule } : {}),
      ...t,
      sourceFeature: mod.id,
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
      const t = traceOf(trace?.states[state], mod.id);
      alerts.push({
        label: `${mod.name} · ${humanize(state)}`,
        severity,
        source: `${mod.id}.state.${state}`,
        justification: t.justification ?? `Estado "${state}" definido na máquina de estados de ${mod.name}.`,
        ...t,
        sourceFeature: mod.id,
      });
    }
    for (const rule of manifest.rules) {
      if (!/(vencer|vencid|bloqu|impedir|limit|n[ãa]o permitir|exigir)/i.test(rule)) continue;
      const t = traceOf(trace?.policies[rule], mod.id);
      alerts.push({
        label: rule.replace(/\.$/, ""),
        severity: "warning",
        source: `${mod.id}.rule.${slug(rule).slice(0, 40)}`,
        justification: t.justification ?? `Regra: "${rule}"`,
        ...t,
        sourceFeature: mod.id,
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
      origin: trace ? "executable_rules" : "master_document",
      sourceModule: mod.id,
      sourceFeature: mod.id,
    });
  }
  const firstEvt = manifest?.events?.[0];
  const evtTrace = firstEvt ? traceOf(trace?.events[firstEvt], mod.id) : { origin: "master_document" as const, sourceModule: mod.id };
  charts.push({
    label: `${mod.name} — evolução`,
    source: `${mod.id}.trend`,
    kind: "trend",
    justification: manifest?.events.length
      ? `Eventos monitorados: ${manifest.events.slice(0, 3).join(", ")}`
      : `Evolução operacional do módulo ${mod.name}.`,
    ...evtTrace,
    sourceFeature: mod.id,
  });

  // Ações rápidas — permissões + transições reais.
  const quickActions: DashboardAction[] = [];
  const canCreate = Object.values(mod.permissions).some((p) => p.includes("create"));
  if (canCreate) {
    quickActions.push({
      label: `Novo ${mod.name}`,
      source: `${mod.id}.create`,
      justification: `Permissão de criação declarada em ${mod.name}.`,
      origin: trace ? "executable_rules" : "master_document",
      sourceModule: mod.id,
      sourceFeature: mod.id,
    });
  }
  if (manifest) {
    for (const t of manifest.transitions.slice(0, 2)) {
      const key = `${t.from}->${t.to}@${t.on}`;
      const tt = traceOf(trace?.transitions[key], mod.id);
      quickActions.push({
        label: humanize(t.on),
        source: `${mod.id}.transition.${t.on}`,
        justification: tt.justification ?? `Transição ${t.from} → ${t.to} definida pelas regras de negócio.`,
        ...tt,
        sourceFeature: mod.id,
      });
    }
  }

  // Indicadores operacionais — automações declaradas.
  const indicators: DashboardKpi[] = manifest
    ? manifest.automations.slice(0, 4).map((a) => {
        const t = traceOf(trace?.automations[a], mod.id);
        return {
          label: a,
          source: `${mod.id}.automation.${slug(a).slice(0, 40)}`,
          justification: t.justification ?? `Automação declarada nas regras de negócio de ${mod.name}.`,
          ...t,
          sourceFeature: mod.id,
        };
      })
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
  business: BusinessRulesOutput | ProjectedBusinessRulesOutput | null,
): DashboardIntelligence[] {
  const projected = business as ProjectedBusinessRulesOutput | null;
  const traceIndex = projected?.__traceIndex ?? null;
  return features.modules.map((mod) => {
    const manifest = business?.manifests.find((m) => m.moduleId === mod.id) ?? null;
    const trace = traceIndex?.get(mod.id) ?? null;
    return deriveDashboardIntelligenceForModule(mod, manifest, trace);
  });
}

export function intelligenceByModule(
  intel: DashboardIntelligence[],
): Record<string, DashboardIntelligence> {
  const out: Record<string, DashboardIntelligence> = {};
  for (const i of intel) out[i.moduleId] = i;
  return out;
}

