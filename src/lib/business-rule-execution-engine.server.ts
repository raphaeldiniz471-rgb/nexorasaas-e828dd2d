/**
 * NEXORA — BUSINESS RULE EXECUTION ENGINE (Etapa 3.1).
 *
 * Converte cada BusinessManifest (política textual) em regras REALMENTE
 * executáveis: evento + condição + ação + resultado + rollback +
 * rastreabilidade + justificativa.
 *
 * Fonte ÚNICA: BusinessRulesOutput (que por sua vez vem do Documento
 * Mestre). Zero hardcode por nicho, zero if(academia), zero listas fixas.
 * Toda regra nasce dos campos do manifesto (states, transitions, events,
 * rules, validations, automations, permissions).
 *
 * Saída consumida por:
 *   - Dashboard Intelligence
 *   - FrontendManifest
 *   - AI Orchestration
 *   - Database Manifest
 *   - Workflow / Living Project Engine
 *   - Role Experience
 */
import type { BusinessManifest, BusinessRulesOutput } from "./business-rules-engine.server";

// ─────────────────────────────────────────────────────────────────────────
// Tipos públicos
// ─────────────────────────────────────────────────────────────────────────
export type ExecutableAction =
  | { kind: "allow" }
  | { kind: "deny"; message: string }
  | { kind: "set_state"; to: string }
  | { kind: "emit_event"; name: string }
  | { kind: "run_automation"; label: string }
  | { kind: "validate"; check: string }
  | { kind: "enforce"; policy: string };

/**
 * Side-effect declarativo emitido pelo Business Runtime. O Adapter apenas
 * materializa — nunca decide. Todos os side-effects nascem exclusivamente
 * de ExecutableRule[] (Master Document ou projeção materializada em
 * `saas_entity_defs`, tratada como projeção persistida de regras).
 */
export type RuntimeSideEffect =
  | { id: string; kind: "record_finance"; entityKey: string; direction: "in" | "out"; amountField: string; descField?: string; status: string }
  | { id: string; kind: "adjust_stock"; entityKey: string; targetEntity: string; delta: "increment" | "decrement"; sourceField: string; qtyField?: string }
  | { id: string; kind: "append_history"; entityKey: string; targetEntity: string; refField: string }
  | { id: string; kind: "generate_image"; entityKey: string; targetField: string }
  | { id: string; kind: "refresh_kpi"; entityKey: string; kpi: string }
  | { id: string; kind: "notify"; entityKey: string; channel: string; template?: string }
  | { id: string; kind: "webhook"; entityKey: string; url?: string }
  | { id: string; kind: "queue"; entityKey: string; job: string }
  // B6.2 — declarações de operação de plataforma autorizadas pelo Runtime.
  // Executores puros só podem materializar quando o Runtime declara.
  | { id: string; kind: "platform_op"; entityKey: string; op: "sync_entity_defs" | "snapshot_kpis" | "set_record_field"; target?: string; field?: string };

export type ExecutableRule = {
  id: string;
  executionId: string;
  kind: "transition" | "validation" | "policy" | "event" | "automation" | "permission";
  event: string;
  condition: string;                    // expressão semântica: "state==active", "role==admin"
  action: ExecutableAction;
  result: string;                       // resumo do efeito
  rollback?: { action: ExecutableAction; when: string; sideEffects?: RuntimeSideEffect[] } | null;
  effects: string[];                    // eventos/automações disparadas em cascata
  /** Side-effects declarativos (materializados pelo Adapter, decididos pelo Runtime). */
  sideEffects?: RuntimeSideEffect[];
  // ── rastreabilidade obrigatória ──
  origin: "master_document" | "entity_automation" | "platform_synth";
  justification: string;
  sourceModule: string;
  sourceFeature: string;
  sourceBusinessRule: string;
  sourceEvent: string;
};

export type BusinessRuleExecutionOutput = {
  rules: ExecutableRule[];
  byModule: Record<string, number>;
  coverage: {
    total: number;
    transitions: number;
    validations: number;
    policies: number;
    events: number;
    automations: number;
    permissions: number;
    withRollback: number;
  };
  signature: string;
};

export type BusinessRuleExecutionAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  findings: Array<{
    code:
      | "MISSING_CONDITION"
      | "MISSING_ACTION"
      | "MISSING_EVENT"
      | "MISSING_ORIGIN"
      | "NON_EXECUTABLE"
      | "ORPHAN_RULE"
      | "DUPLICATE_RULE"
      | "CONFLICT"
      | "INFINITE_LOOP"
      | "INVALID_TRANSITION";
    ruleId?: string;
    detail: string;
  }>;
};

// ─────────────────────────────────────────────────────────────────────────
// Utilitários (determinísticos, sem randômico)
// ─────────────────────────────────────────────────────────────────────────
function slug(s: string): string {
  return (s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function hash(s: string): string {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

function classifyPolicy(text: string): { negation: boolean; token: string } {
  const t = text.toLowerCase();
  const negation = /\b(n[ãa]o|nunca|impedir|bloquear|proibir|evitar|apenas|somente)\b/.test(t);
  return { negation, token: slug(text).slice(0, 48) };
}

function buildEventName(module: string, verb: string): string {
  return `${slug(module)}.${slug(verb)}`;
}

// ─────────────────────────────────────────────────────────────────────────
// Compilação — manifesto → regras executáveis
// ─────────────────────────────────────────────────────────────────────────
function compileManifest(m: BusinessManifest, index: number): ExecutableRule[] {
  const out: ExecutableRule[] = [];
  const mid = slug(m.moduleId || m.moduleName);
  const stateSet = new Set(m.states.map(slug));

  const push = (r: Omit<ExecutableRule, "id" | "executionId" | "origin" | "sourceModule" | "sourceFeature">): void => {
    const base = `${mid}:${r.kind}:${r.event}:${r.condition}:${JSON.stringify(r.action)}`;
    const id = `br_${mid}_${r.kind}_${hash(base)}`;
    out.push({
      id,
      executionId: `exec_${index}_${hash(id)}`,
      origin: "master_document",
      sourceModule: m.moduleId,
      sourceFeature: m.moduleName,
      ...r,
    });
  };

  // 1) Transições → set_state + rollback natural
  for (const t of m.transitions) {
    const from = slug(t.from);
    const to = slug(t.to);
    const evt = buildEventName(m.moduleId, t.on);
    push({
      kind: "transition",
      event: evt,
      condition: `state==${from}`,
      action: { kind: "set_state", to },
      result: `state→${to}`,
      rollback: { action: { kind: "set_state", to: from }, when: "rollback_requested" },
      effects: [`emit:${mid}.state_changed`],
      justification: `Transição derivada da máquina de estados de ${m.moduleName}: ${t.from} → ${t.to} em ${t.on}.`,
      sourceBusinessRule: `${t.from}→${t.to} on ${t.on}`,
      sourceEvent: evt,
    });
  }

  // 2) Validações → validate
  for (const v of m.validations) {
    const evt = buildEventName(m.moduleId, "write");
    push({
      kind: "validation",
      event: evt,
      condition: `input:${slug(v)}`,
      action: { kind: "validate", check: v },
      result: `assert(${v})`,
      rollback: null,
      effects: [`emit:${mid}.validation_failed`],
      justification: `Validação declarada no BusinessManifest de ${m.moduleName}.`,
      sourceBusinessRule: v,
      sourceEvent: evt,
    });
  }

  // 3) Regras textuais → policy (deny quando negação, enforce caso contrário)
  for (const rule of m.rules) {
    const { negation, token } = classifyPolicy(rule);
    const evt = buildEventName(m.moduleId, negation ? "action_requested" : "action_evaluated");
    const action: ExecutableAction = negation
      ? { kind: "deny", message: rule }
      : { kind: "enforce", policy: rule };
    push({
      kind: "policy",
      event: evt,
      condition: `policy:${token}`,
      action,
      result: negation ? "denied" : "enforced",
      rollback: null,
      effects: [negation ? `emit:${mid}.denied` : `emit:${mid}.enforced`],
      justification: `Regra textual do Documento Mestre em ${m.moduleName}.`,
      sourceBusinessRule: rule,
      sourceEvent: evt,
    });
  }

  // 4) Eventos declarados → emit_event
  for (const e of m.events) {
    const evt = e.includes(".") ? e : buildEventName(m.moduleId, e);
    push({
      kind: "event",
      event: evt,
      condition: "always",
      action: { kind: "emit_event", name: evt },
      result: `emit(${evt})`,
      rollback: null,
      effects: (m.automations ?? [])
        .filter((a) => a.toLowerCase().split(/\s+/).some((w) => e.toLowerCase().includes(w)))
        .map((a) => `automation:${slug(a)}`),
      justification: `Evento declarado em ${m.moduleName}.`,
      sourceBusinessRule: e,
      sourceEvent: evt,
    });
  }

  // 5) Automações → run_automation ligada a evento correlato
  for (const a of m.automations) {
    const trigger = m.events.find((e) => a.toLowerCase().split(/\s+/).some((w) => e.toLowerCase().includes(w)))
      ?? m.events[0]
      ?? `${slug(m.moduleId)}.updated`;
    const evt = trigger.includes(".") ? trigger : buildEventName(m.moduleId, trigger);
    push({
      kind: "automation",
      event: evt,
      condition: "on_event",
      action: { kind: "run_automation", label: a },
      result: `run(${slug(a)})`,
      rollback: { action: { kind: "run_automation", label: `compensate:${a}` }, when: "automation_failed" },
      effects: [`emit:${mid}.automation_ran`],
      justification: `Automação declarada em ${m.moduleName}.`,
      sourceBusinessRule: a,
      sourceEvent: evt,
    });
  }

  // 6) Permissões → allow/deny por role
  for (const [role, actions] of Object.entries(m.permissions ?? {})) {
    for (const act of actions) {
      const evt = buildEventName(m.moduleId, act);
      push({
        kind: "permission",
        event: evt,
        condition: `role==${slug(role)}`,
        action: { kind: "allow" },
        result: `allow(${role},${act})`,
        rollback: null,
        effects: [],
        justification: `Permissão declarada em ${m.moduleName} para o papel ${role}.`,
        sourceBusinessRule: `${role}:${act}`,
        sourceEvent: evt,
      });
    }
  }

  // 6b) Deny implícito para papéis não listados em ações CRUD que existem
  const declaredActions = new Set<string>();
  for (const actions of Object.values(m.permissions ?? {})) for (const a of actions) declaredActions.add(a);
  if (declaredActions.size > 0) {
    for (const act of declaredActions) {
      const evt = buildEventName(m.moduleId, act);
      push({
        kind: "permission",
        event: evt,
        condition: "role_not_in_manifest",
        action: { kind: "deny", message: `Sem permissão para ${act} em ${m.moduleName}.` },
        result: "denied",
        rollback: null,
        effects: [],
        justification: `Fallback de permissão: papéis fora do manifesto não podem ${act}.`,
        sourceBusinessRule: `deny:${act}`,
        sourceEvent: evt,
      });
    }
  }

  return out;
}

// ─────────────────────────────────────────────────────────────────────────
// API pública
// ─────────────────────────────────────────────────────────────────────────
export function buildExecutableRules(business: BusinessRulesOutput): BusinessRuleExecutionOutput {
  const rules: ExecutableRule[] = [];
  business.manifests.forEach((m, i) => rules.push(...compileManifest(m, i)));

  const byModule: Record<string, number> = {};
  for (const r of rules) byModule[r.sourceModule] = (byModule[r.sourceModule] ?? 0) + 1;

  const coverage = {
    total: rules.length,
    transitions: rules.filter((r) => r.kind === "transition").length,
    validations: rules.filter((r) => r.kind === "validation").length,
    policies: rules.filter((r) => r.kind === "policy").length,
    events: rules.filter((r) => r.kind === "event").length,
    automations: rules.filter((r) => r.kind === "automation").length,
    permissions: rules.filter((r) => r.kind === "permission").length,
    withRollback: rules.filter((r) => !!r.rollback).length,
  };

  const sig = rules.map((r) => `${r.kind}:${r.event}:${r.condition}`).sort().join("|");
  const signature = `bree_${rules.length}_${hash(sig)}`;

  return { rules, byModule, coverage, signature };
}

// ─────────────────────────────────────────────────────────────────────────
// Auditoria interna — BusinessRuleExecutionAudit
// ─────────────────────────────────────────────────────────────────────────
export function auditBusinessRuleExecution(
  out: BusinessRuleExecutionOutput,
  business: BusinessRulesOutput,
): BusinessRuleExecutionAudit {
  const errors: string[] = [];
  const warnings: string[] = [];
  const findings: BusinessRuleExecutionAudit["findings"] = [];

  const seenFingerprint = new Map<string, string>();
  const conflictMap = new Map<string, Set<string>>(); // event+condition → set(action)

  // módulos com regras compiladas
  const coveredModules = new Set(Object.keys(out.byModule));
  for (const m of business.manifests) {
    if (!coveredModules.has(m.moduleId)) {
      findings.push({ code: "ORPHAN_RULE", detail: `módulo ${m.moduleId} sem regras executáveis` });
      errors.push(`orphan_module:${m.moduleId}`);
    }
  }

  // states válidos por módulo (para transições)
  const statesByModule = new Map<string, Set<string>>();
  for (const m of business.manifests) statesByModule.set(m.moduleId, new Set(m.states.map(slug)));

  for (const r of out.rules) {
    if (!r.event) { findings.push({ code: "MISSING_EVENT", ruleId: r.id, detail: "regra sem evento" }); errors.push(r.id); }
    if (!r.condition) { findings.push({ code: "MISSING_CONDITION", ruleId: r.id, detail: "regra sem condição" }); errors.push(r.id); }
    if (!r.action || !r.action.kind) { findings.push({ code: "MISSING_ACTION", ruleId: r.id, detail: "regra sem ação" }); errors.push(r.id); }
    if ((r.origin !== "master_document" && r.origin !== "entity_automation") || !r.sourceModule || !r.sourceBusinessRule) {
      findings.push({ code: "MISSING_ORIGIN", ruleId: r.id, detail: "rastreabilidade incompleta" });
      errors.push(r.id);
    }
    // non-executable = ação sem payload mínimo
    if (r.action?.kind === "set_state" && !r.action.to) {
      findings.push({ code: "NON_EXECUTABLE", ruleId: r.id, detail: "set_state sem destino" });
      errors.push(r.id);
    }
    if (r.action?.kind === "run_automation" && !r.action.label) {
      findings.push({ code: "NON_EXECUTABLE", ruleId: r.id, detail: "automação sem label" });
      errors.push(r.id);
    }

    // transições inválidas
    if (r.kind === "transition" && r.action.kind === "set_state") {
      const states = statesByModule.get(r.sourceModule);
      const from = r.condition.replace(/^state==/, "");
      const to = r.action.to;
      if (states && (!states.has(from) || !states.has(to))) {
        findings.push({ code: "INVALID_TRANSITION", ruleId: r.id, detail: `${from}→${to} fora da máquina` });
        warnings.push(r.id);
      }
      if (from && from === to) {
        findings.push({ code: "INFINITE_LOOP", ruleId: r.id, detail: `transição auto-referente em ${from}` });
        warnings.push(r.id);
      }
    }

    // duplicatas
    const fp = `${r.sourceModule}|${r.kind}|${r.event}|${r.condition}|${JSON.stringify(r.action)}`;
    if (seenFingerprint.has(fp)) {
      findings.push({ code: "DUPLICATE_RULE", ruleId: r.id, detail: `duplicada de ${seenFingerprint.get(fp)}` });
      warnings.push(r.id);
    } else {
      seenFingerprint.set(fp, r.id);
    }

    // conflitos (mesmo evento+condição → ações divergentes)
    const key = `${r.sourceModule}|${r.event}|${r.condition}`;
    const set = conflictMap.get(key) ?? new Set<string>();
    set.add(r.action.kind);
    conflictMap.set(key, set);
  }

  for (const [key, set] of conflictMap.entries()) {
    // allow + deny no mesmo evento/condição = conflito
    if (set.has("allow") && set.has("deny")) {
      findings.push({ code: "CONFLICT", detail: `allow/deny simultâneos em ${key}` });
      errors.push(`conflict:${key}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, findings };
}

export const BusinessRuleExecutionEngine = {
  build: buildExecutableRules,
  audit: auditBusinessRuleExecution,
};
