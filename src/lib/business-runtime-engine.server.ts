/**
 * NEXORA — BUSINESS RUNTIME ENGINE (Bloco 4).
 *
 * AUTORIDADE ABSOLUTA: única superfície permitida a validar regras,
 * alterar estados, emitir eventos, executar automações, conceder
 * permissões e decidir comportamento.
 *
 * Fonte de leitura EXCLUSIVA: `ExecutableRule[]` (`spec.executableRules`)
 * + projeção `spec.businessRules` (com `__traceIndex`). Nunca lê
 * `businessRulesRaw`.
 *
 * Runtime puro: sem I/O, sem dependência de request context. Chamável
 * tanto em build (pipeline) quanto em runtime (handlers / server fns).
 */
import type {
  ExecutableRule,
  ExecutableAction,
  BusinessRuleExecutionOutput,
} from "./business-rule-execution-engine.server";
import type {
  ProjectedBusinessRulesOutput,
  ManifestTraceIndex,
  RuleTraceEntry,
} from "./executable-rule-projections.server";

// ─────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────
export type RuntimeTrace = {
  executionId: string;
  sourceExecutableRule: string;
  sourceBusinessRule: string;
  justification: string;
  projectionSignature: string;
};

export type RuntimeDecision = {
  ok: boolean;
  effect: "allow" | "deny" | "noop";
  message?: string;
  actions: ExecutableAction[];
  transitions: Array<{ to: string; from?: string }>;
  emitted: string[];
  automations: string[];
  rollbackChain: ExecutableAction[];
  trace: RuntimeTrace[];
};

export type RuntimeContext = {
  role?: string;
  state?: string;
  entity?: string;
  moduleId?: string;
  payload?: Record<string, unknown>;
};

export type BusinessRuntime = {
  signature: string;
  ruleCount: number;
  evaluate: (event: string, ctx?: RuntimeContext) => RuntimeDecision;
  canPerform: (
    action: "read" | "create" | "update" | "delete" | string,
    ctx?: RuntimeContext,
  ) => RuntimeDecision;
  transitionState: (
    from: string,
    to: string,
    ctx?: RuntimeContext,
  ) => RuntimeDecision;
  emit: (event: string, ctx?: RuntimeContext) => RuntimeDecision;
  runAutomation: (label: string, ctx?: RuntimeContext) => RuntimeDecision;
  rulesForModule: (moduleId: string) => ExecutableRule[];
  traceIndex: (moduleId: string) => ManifestTraceIndex | null;
};

type SpecLike = {
  executableRules?: BusinessRuleExecutionOutput | null;
  businessRules?: ProjectedBusinessRulesOutput | null;
  /** Marca explícita — permite Runtime sem ExecutableRule[] APENAS em projetos legacy. */
  __legacy?: boolean;
};

export class EmptyRuntimeForbidden extends Error {
  readonly code = "EMPTY_RUNTIME_FORBIDDEN";
  constructor(reason: string) {
    super(`EMPTY_RUNTIME_FORBIDDEN: ${reason}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Fábrica
// ─────────────────────────────────────────────────────────────────────────
export function createBusinessRuntime(spec: SpecLike): BusinessRuntime {
  const exec = spec.executableRules;
  const projection = spec.businessRules;
  const rules: ExecutableRule[] = exec?.rules ?? [];
  const isLegacy = spec.__legacy === true;
  if (rules.length === 0 && !isLegacy) {
    throw new EmptyRuntimeForbidden(
      "spec sem executableRules e projeto não marcado como legacy",
    );
  }
  const signature =
    exec?.signature ??
    projection?.__executionSignature ??
    (isLegacy ? "runtime:legacy" : "runtime:empty");

  const byModule = new Map<string, ExecutableRule[]>();
  for (const r of rules) {
    const arr = byModule.get(r.sourceModule) ?? [];
    arr.push(r);
    byModule.set(r.sourceModule, arr);
  }
  const traceIdx = projection?.__traceIndex ?? new Map<string, ManifestTraceIndex>();

  const traceOf = (r: ExecutableRule): RuntimeTrace => ({
    executionId: r.executionId,
    sourceExecutableRule: r.id,
    sourceBusinessRule: r.sourceBusinessRule,
    justification: r.justification,
    projectionSignature: signature,
  });

  const empty = (): RuntimeDecision => ({
    ok: true,
    effect: "noop",
    actions: [],
    transitions: [],
    emitted: [],
    automations: [],
    rollbackChain: [],
    trace: [],
  });

  const matchesCtx = (r: ExecutableRule, ctx?: RuntimeContext): boolean => {
    if (!ctx) return true;
    if (ctx.moduleId && r.sourceModule !== ctx.moduleId) return false;
    const cond = r.condition ?? "";
    if (ctx.role && /role==/.test(cond)) {
      const m = cond.match(/role==([\w-]+)/);
      if (m && m[1] !== ctx.role) return false;
    }
    if (ctx.state && /state==/.test(cond)) {
      const m = cond.match(/state==([\w-]+)/);
      if (m && m[1] !== ctx.state) return false;
    }
    return true;
  };

  const decide = (
    matched: ExecutableRule[],
    fallbackEffect: "allow" | "noop" = "noop",
  ): RuntimeDecision => {
    if (!matched.length) return { ...empty(), effect: fallbackEffect };
    const actions: ExecutableAction[] = [];
    const transitions: RuntimeDecision["transitions"] = [];
    const emitted: string[] = [];
    const automations: string[] = [];
    const rollbackChain: ExecutableAction[] = [];
    const trace: RuntimeTrace[] = [];
    let effect: RuntimeDecision["effect"] = fallbackEffect;
    let message: string | undefined;

    for (const r of matched) {
      actions.push(r.action);
      trace.push(traceOf(r));
      if (r.rollback) rollbackChain.push(r.rollback.action);
      switch (r.action.kind) {
        case "allow":
          if (effect !== "deny") effect = "allow";
          break;
        case "deny":
          effect = "deny";
          message = r.action.message;
          break;
        case "set_state":
          transitions.push({ to: r.action.to });
          break;
        case "emit_event":
          emitted.push(r.action.name);
          break;
        case "run_automation":
          automations.push(r.action.label);
          break;
        default:
          break;
      }
      for (const eff of r.effects ?? []) {
        if (eff.startsWith("automation:")) automations.push(eff.slice(11));
        else emitted.push(eff);
      }
    }
    return {
      ok: effect !== "deny",
      effect,
      message,
      actions,
      transitions,
      emitted,
      automations,
      rollbackChain,
      trace,
    };
  };

  return {
    signature,
    ruleCount: rules.length,
    evaluate(event, ctx) {
      const matched = rules.filter(
        (r) =>
          matchesCtx(r, ctx) &&
          (r.event === event ||
            r.sourceEvent === event ||
            (event && r.event?.endsWith(`.${event}`))),
      );
      return decide(matched);
    },
    canPerform(action, ctx) {
      const matched = rules.filter((r) => {
        if (r.kind !== "permission") return false;
        if (!matchesCtx(r, ctx)) return false;
        return r.event === action || r.event.endsWith(`.${action}`);
      });
      // default deny quando existe alguma permissão declarada para essa ação
      const anyPermRule = rules.some(
        (r) => r.kind === "permission" && (r.event === action || r.event.endsWith(`.${action}`)),
      );
      if (!matched.length) {
        return anyPermRule
          ? { ...empty(), ok: false, effect: "deny", message: "not permitted" }
          : { ...empty(), effect: "allow", ok: true };
      }
      return decide(matched, "allow");
    },
    transitionState(from, to, ctx) {
      const matched = rules.filter(
        (r) =>
          r.kind === "transition" &&
          matchesCtx(r, ctx) &&
          r.action.kind === "set_state" &&
          r.action.to === to,
      );
      if (!matched.length) {
        return {
          ...empty(),
          ok: false,
          effect: "deny",
          message: `transition ${from}->${to} não declarada`,
        };
      }
      return decide(matched);
    },
    emit(event, ctx) {
      const matched = rules.filter(
        (r) =>
          matchesCtx(r, ctx) &&
          (r.kind === "event" || r.kind === "automation") &&
          (r.event === event || r.sourceEvent === event),
      );
      return decide(matched);
    },
    runAutomation(label, ctx) {
      const matched = rules.filter(
        (r) =>
          r.kind === "automation" &&
          matchesCtx(r, ctx) &&
          r.action.kind === "run_automation" &&
          r.action.label === label,
      );
      return decide(matched);
    },
    rulesForModule(moduleId) {
      return byModule.get(moduleId) ?? [];
    },
    traceIndex(moduleId) {
      return traceIdx.get(moduleId) ?? null;
    },
  };
}

// Reexport util para consumidores que só precisam de trace
export function traceEntryToRuntimeTrace(
  entry: RuleTraceEntry,
  signature: string,
): RuntimeTrace {
  return {
    executionId: entry.executionId,
    sourceExecutableRule: entry.ruleId,
    sourceBusinessRule: entry.sourceBusinessRule,
    justification: entry.justification,
    projectionSignature: signature,
  };
}
