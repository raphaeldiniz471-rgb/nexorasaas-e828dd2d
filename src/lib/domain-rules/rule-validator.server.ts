/**
 * NEXORA — RULE VALIDATOR.
 * Bloqueia contratos de regra inconsistentes ANTES da compilação.
 */
import type { DomainRule, DomainRulesContract } from "./contract";

export type RuleValidationIssue = {
  ruleId: string;
  code: string;
  message: string;
  level: "error" | "warning";
};

export type RuleValidationReport = {
  valid: boolean;
  issues: RuleValidationIssue[];
  errors: RuleValidationIssue[];
  warnings: RuleValidationIssue[];
};

function validateRule(rule: DomainRule, known: Set<string>): RuleValidationIssue[] {
  const issues: RuleValidationIssue[] = [];
  const err = (code: string, message: string) => issues.push({ ruleId: rule.ruleId, code, message, level: "error" });
  const warn = (code: string, message: string) => issues.push({ ruleId: rule.ruleId, code, message, level: "warning" });

  if (!rule.name) err("MISSING_NAME", "regra sem nome canônico");
  if (!rule.description) err("MISSING_DESCRIPTION", "regra sem descrição");
  if (!rule.entities.length) warn("NO_ENTITY", "regra sem entidade associada");
  if (!rule.sourceRequirements.length && rule.origin === "EXPLICIT")
    err("UNTRACEABLE", "regra explícita sem requisito de origem");
  if (rule.origin === "INFERRED" && rule.confidence === "HIGH" && rule.sourceTrace.extractionType === "explicit")
    err("FALSE_EXPLICIT", "regra inferida marcada como explícita");
  if ((rule.severity === "CRITICAL" || rule.severity === "HIGH") && rule.enforcement === "FRONTEND")
    err("FRONTEND_ONLY_CRITICAL", "regra crítica não pode ser garantida apenas no frontend");
  if ((rule.severity === "CRITICAL" || rule.severity === "HIGH") && !rule.verification.required)
    err("VERIFICATION_NOT_REQUIRED", "regra crítica precisa exigir verificação executável");
  if (rule.status === "VERIFIED") err("PREMATURE_VERIFIED", "status VERIFIED só pode existir com evidência de execução");
  for (const e of rule.entities) if (known.size && !known.has(e)) warn("UNKNOWN_ENTITY", `entidade desconhecida: ${e}`);
  return issues;
}

export function validateDomainRules(
  contract: DomainRulesContract,
  knownEntities: string[] = [],
): RuleValidationReport {
  const known = new Set(knownEntities);
  const issues: RuleValidationIssue[] = [];
  const names = new Set<string>();

  for (const rule of contract.rules) {
    issues.push(...validateRule(rule, known));
    const key = `${rule.category}:${rule.name}`;
    if (names.has(key)) issues.push({ ruleId: rule.ruleId, code: "DUPLICATE_RULE", message: key, level: "error" });
    names.add(key);
  }

  const ids = new Set(contract.rules.map((r) => r.ruleId));
  for (const d of contract.dependencies) {
    for (const dep of d.dependsOn) {
      if (!ids.has(dep))
        issues.push({ ruleId: d.ruleId, code: "DANGLING_DEPENDENCY", message: `dependência inexistente ${dep}`, level: "error" });
    }
  }
  for (const sm of contract.stateMachines) {
    if (!sm.states.includes(sm.initial))
      issues.push({ ruleId: sm.ruleId, code: "BAD_INITIAL_STATE", message: sm.initial, level: "error" });
    for (const t of sm.transitions) {
      if (!sm.states.includes(t.from) || !sm.states.includes(t.to))
        issues.push({ ruleId: sm.ruleId, code: "BAD_TRANSITION", message: `${t.from} → ${t.to}`, level: "error" });
      if (sm.forbiddenTransitions.some((f) => f.from === t.from && f.to === t.to))
        issues.push({ ruleId: sm.ruleId, code: "CONFLICTING_TRANSITION", message: `${t.from} → ${t.to}`, level: "error" });
    }
  }

  const errors = issues.filter((i) => i.level === "error");
  return { valid: errors.length === 0, issues, errors, warnings: issues.filter((i) => i.level === "warning") };
}
