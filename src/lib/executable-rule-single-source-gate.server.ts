/**
 * NEXORA — EXECUTABLE RULE SINGLE SOURCE GATE (Etapa 3.2 · Bloco 1 fechado).
 *
 * Bloqueia entrega/regeneração quando `spec.executableRules` existe mas a
 * spec ainda indica que algum engine consumiu o BusinessManifest bruto como
 * fonte oficial de comportamento. Em modo LEGACY (sem executableRules) o
 * gate apenas registra e libera.
 *
 * Além do audit final, expõe `assertExecutableSingleSource(spec, stage)` —
 * usado no início de cada agente downstream (Database, Frontend, Role, AI,
 * Enterprise Quality) e do Living Project Engine. Falha lança
 * `ExecutableSingleSourceViolation` para abortar o estágio.
 */
import type { BusinessRuleExecutionOutput } from "./business-rule-execution-engine.server";
import type { BusinessRulesOutput } from "./business-rules-engine.server";
import type { ProjectedBusinessRulesOutput } from "./executable-rule-projections.server";

export type ExecutableRuleSingleSourceReport = {
  ok: boolean;
  mode: "executable_rules" | "legacy" | "absent";
  errors: string[];
  warnings: string[];
  signature: string | null;
};

export type SingleSourceInput = {
  executableRules?: BusinessRuleExecutionOutput | null;
  businessRules?: BusinessRulesOutput | ProjectedBusinessRulesOutput | null;
  businessRulesSource?: "executable_rules" | "legacy";
};

export function auditExecutableRuleSingleSource(
  spec: SingleSourceInput,
): ExecutableRuleSingleSourceReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!spec.executableRules) {
    if (!spec.businessRules) {
      return { ok: true, mode: "absent", errors, warnings, signature: null };
    }
    return {
      ok: true,
      mode: "legacy",
      errors,
      warnings: ["executable_rules_absent: modo LEGACY ativo (projeto antigo)"],
      signature: null,
    };
  }

  const br = spec.businessRules as ProjectedBusinessRulesOutput | undefined;
  const source = spec.businessRulesSource ?? br?.__source;

  if (source !== "executable_rules") {
    errors.push(
      `single_source_violation: spec.businessRulesSource=${source ?? "unset"} — engines ainda consomem BusinessManifest bruto`,
    );
  }
  if (!br?.__executionSignature || br.__executionSignature !== spec.executableRules.signature) {
    errors.push("projection_signature_mismatch: businessRules não é projeção de executableRules");
  }

  return {
    ok: errors.length === 0,
    mode: "executable_rules",
    errors,
    warnings,
    signature: spec.executableRules.signature,
  };
}

export class ExecutableSingleSourceViolation extends Error {
  readonly code = "EXECUTABLE_SINGLE_SOURCE_VIOLATION";
  readonly stage: string;
  readonly report: ExecutableRuleSingleSourceReport;
  constructor(stage: string, report: ExecutableRuleSingleSourceReport) {
    super(`[${stage}] single-source violation: ${report.errors.join(" | ")}`);
    this.stage = stage;
    this.report = report;
  }
}

/**
 * Enforcement por-agente. Lança se `executableRules` existe mas a spec não
 * está usando a projeção como fonte oficial. LEGACY/ABSENT liberam.
 */
export function assertExecutableSingleSource(
  spec: SingleSourceInput,
  stage: string,
): ExecutableRuleSingleSourceReport {
  const report = auditExecutableRuleSingleSource(spec);
  if (!report.ok) throw new ExecutableSingleSourceViolation(stage, report);
  return report;
}
