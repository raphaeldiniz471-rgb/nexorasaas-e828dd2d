/**
 * NEXORA — EXECUTABLE RULE PROJECTIONS (Etapa 3.2).
 *
 * Reconstitui uma view compatível com `BusinessRulesOutput` a partir de
 * `ExecutableRule[]`. Após esta etapa, TODOS os engines (Dashboard,
 * Frontend, Role Experience, AI Orchestration, Database, Living, UI
 * Composer, Renderer) leem apenas a projeção — o `BusinessManifest`
 * bruto passa a ser apenas documento de origem.
 *
 * Metadados que não descrevem comportamento (moduleName, objective,
 * kpis, dependencies, integrations) são preservados do documento
 * original — são artefatos de origem, não regras executáveis.
 */
import type {
  BusinessManifest,
  BusinessRulesOutput,
} from "./business-rules-engine.server";
import type {
  BusinessRuleExecutionOutput,
  ExecutableRule,
} from "./business-rule-execution-engine.server";

export type RuleTraceEntry = {
  executionId: string;
  ruleId: string;
  sourceBusinessRule: string;
  justification: string;
};

export type ManifestTraceIndex = {
  states: Record<string, RuleTraceEntry>;
  transitions: Record<string, RuleTraceEntry>; // key: `${from}->${to}@${on}`
  events: Record<string, RuleTraceEntry>;
  validations: Record<string, RuleTraceEntry>;
  policies: Record<string, RuleTraceEntry>;
  automations: Record<string, RuleTraceEntry>;
  permissions: Record<string, RuleTraceEntry>; // key: `${role}:${action}`
};

export type ProjectedBusinessManifest = import("./business-rules-engine.server").BusinessManifest & {
  __trace?: ManifestTraceIndex;
  __executionSignature?: string;
};

export type ProjectedBusinessRulesOutput = BusinessRulesOutput & {
  __source: "executable_rules" | "legacy";
  __executionSignature?: string;
  __ruleIndex?: Map<string, ExecutableRule[]>; // moduleId → rules
  __traceIndex?: Map<string, ManifestTraceIndex>; // moduleId → índice de traços
};


function shortEvent(mid: string, evt: string): string {
  const prefix = `${mid}.`;
  return evt.startsWith(prefix) ? evt.slice(prefix.length) : evt;
}

function projectManifest(
  base: BusinessManifest,
  rules: ExecutableRule[],
  executionSignature: string,
): ProjectedBusinessManifest {
  const mid = base.moduleId;
  const states = new Set<string>();
  const transitions: BusinessManifest["transitions"] = [];
  const events = new Set<string>();
  const policies: string[] = [];
  const validations: string[] = [];
  const automations: string[] = [];
  const permissions: Record<string, Array<"read" | "create" | "update" | "delete">> = {};
  const trace: ManifestTraceIndex = {
    states: {}, transitions: {}, events: {}, validations: {}, policies: {}, automations: {}, permissions: {},
  };
  const traceEntry = (r: ExecutableRule): RuleTraceEntry => ({
    executionId: r.executionId,
    ruleId: r.id,
    sourceBusinessRule: r.sourceBusinessRule,
    justification: r.justification,
  });

  for (const r of rules) {
    if (r.kind === "transition" && r.action.kind === "set_state") {
      const from = r.condition.replace(/^state==/, "");
      const to = r.action.to;
      const on = shortEvent(mid, r.event);
      if (from) { states.add(from); trace.states[from] ??= traceEntry(r); }
      if (to) { states.add(to); trace.states[to] ??= traceEntry(r); }
      transitions.push({ from, to, on });
      trace.transitions[`${from}->${to}@${on}`] = traceEntry(r);
    } else if (r.kind === "event") {
      const evt = shortEvent(mid, r.event);
      events.add(evt);
      trace.events[evt] = traceEntry(r);
    } else if (r.kind === "policy") {
      policies.push(r.sourceBusinessRule);
      trace.policies[r.sourceBusinessRule] = traceEntry(r);
    } else if (r.kind === "validation") {
      validations.push(r.sourceBusinessRule);
      trace.validations[r.sourceBusinessRule] = traceEntry(r);
    } else if (r.kind === "automation") {
      automations.push(r.sourceBusinessRule);
      trace.automations[r.sourceBusinessRule] = traceEntry(r);
    } else if (r.kind === "permission" && r.action.kind === "allow") {
      const m = /^role==(.+)$/.exec(r.condition);
      if (!m) continue;
      const role = m[1];
      const act = shortEvent(mid, r.event) as "read" | "create" | "update" | "delete";
      const bucket = permissions[role] ?? [];
      if (!bucket.includes(act) && ["read", "create", "update", "delete"].includes(act)) {
        bucket.push(act);
      }
      permissions[role] = bucket;
      trace.permissions[`${role}:${act}`] = traceEntry(r);
    }
  }

  const manifest: ProjectedBusinessManifest = {
    moduleId: base.moduleId,
    moduleName: base.moduleName,
    objective: base.objective,
    states: Array.from(states),
    transitions,
    events: Array.from(events),
    rules: policies,
    validations,
    dependencies: base.dependencies,
    automations,
    permissions: Object.keys(permissions).length ? permissions : base.permissions,
    integrations: base.integrations,
    kpis: base.kpis,
    origin: "master_document",
  };
  manifest.__trace = trace;
  manifest.__executionSignature = executionSignature;
  return manifest;
}


export function projectBusinessRulesFromExecutable(
  executable: BusinessRuleExecutionOutput,
  originalBusiness: BusinessRulesOutput,
): ProjectedBusinessRulesOutput {
  const byModule = new Map<string, ExecutableRule[]>();
  for (const r of executable.rules) {
    const arr = byModule.get(r.sourceModule) ?? [];
    arr.push(r);
    byModule.set(r.sourceModule, arr);
  }

  const manifests: ProjectedBusinessManifest[] = originalBusiness.manifests.map((m) =>
    projectManifest(m, byModule.get(m.moduleId) ?? [], executable.signature),
  );

  const traceIndex = new Map<string, ManifestTraceIndex>();
  for (const m of manifests) {
    if (m.__trace) traceIndex.set(m.moduleId, m.__trace);
  }

  const coverage = {
    total: manifests.length,
    withStates: manifests.filter((m) => m.states.length > 0).length,
    withEvents: manifests.filter((m) => m.events.length > 0).length,
    withValidations: manifests.filter((m) => m.validations.length > 0).length,
    withAutomations: manifests.filter((m) => m.automations.length > 0).length,
    withDependencies: manifests.filter((m) => m.dependencies.length > 0).length,
  };

  return {
    manifests,
    coverage,
    signature: `proj_${executable.signature}`,
    __source: "executable_rules",
    __executionSignature: executable.signature,
    __ruleIndex: byModule,
    __traceIndex: traceIndex,
  };
}


/** Fonte oficial de comportamento — Executable quando existe, LEGACY caso contrário. */
export function resolveBehaviorSource(spec: {
  executableRules?: BusinessRuleExecutionOutput | null;
  businessRules?: BusinessRulesOutput | null;
}): ProjectedBusinessRulesOutput | null {
  if (spec.executableRules && spec.businessRules) {
    return projectBusinessRulesFromExecutable(spec.executableRules, spec.businessRules);
  }
  if (spec.businessRules) {
    return { ...spec.businessRules, __source: "legacy" };
  }
  return null;
}

/** Índice moduleId → ExecutableRule[] para rastreabilidade em widgets/screens. */
export function executableRuleIndex(
  executable: BusinessRuleExecutionOutput | null | undefined,
): Map<string, ExecutableRule[]> {
  const out = new Map<string, ExecutableRule[]>();
  if (!executable) return out;
  for (const r of executable.rules) {
    const arr = out.get(r.sourceModule) ?? [];
    arr.push(r);
    out.set(r.sourceModule, arr);
  }
  return out;
}
