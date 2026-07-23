/**
 * NEXORA — EXECUTABLE RULE SINGLE SOURCE GATE (Etapa 3.2).
 *
 * Bloqueia entrega quando `spec.executableRules` existe mas a spec ainda
 * indica que algum engine consumiu o BusinessManifest bruto como fonte
 * oficial de comportamento. Em modo LEGACY (sem executableRules) o gate
 * apenas registra e libera.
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

export function auditExecutableRuleSingleSource(spec: {
  executableRules?: BusinessRuleExecutionOutput | null;
  businessRules?: BusinessRulesOutput | ProjectedBusinessRulesOutput | null;
  businessRulesSource?: "executable_rules" | "legacy";
}): ExecutableRuleSingleSourceReport {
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
