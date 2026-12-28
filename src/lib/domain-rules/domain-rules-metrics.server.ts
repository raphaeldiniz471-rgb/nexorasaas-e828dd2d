/**
 * NEXORA — MÉTRICAS DE DOMAIN RULES.
 * Derivadas somente de contrato + evidência real.
 */
import type { DomainRulesContract, RuleImplementationPlan, RuleTest, RuleVerificationEvidence } from "./contract";
import type { RuleVerificationReport } from "./rule-verification-engine.server";

export type DomainRulesMetrics = {
  domain_rules_detected: number;
  domain_rules_explicit: number;
  domain_rules_inferred: number;
  domain_rules_verified: number;
  domain_rules_failed: number;
  critical_rules_verified: number;
  high_rules_verified: number;
  rule_verification_rate: number;
  rule_repair_success_rate: number;
  rule_false_positive_rate: number;
  rules_without_tests: number;
  rules_without_implementation: number;
  rules_in_database: number;
  rules_in_backend: number;
  rules_with_evidence: number;
  requirements_without_rule_mapping: number;
};

const rate = (n: number, d: number) => (d ? Number((n / d).toFixed(4)) : 0);

export function computeDomainRulesMetrics(input: {
  contract: DomainRulesContract;
  tests: RuleTest[];
  plans: RuleImplementationPlan[];
  report: RuleVerificationReport;
  requirementIds?: string[];
  repairs?: { ruleId: string; success: boolean }[];
}): DomainRulesMetrics {
  const rules = input.report.contract.rules;
  const mapped = new Set(rules.flatMap((r) => r.sourceRequirements));
  const withTests = new Set(input.tests.map((t) => t.ruleId));
  const implemented = new Set(input.plans.filter((p) => p.implemented).map((p) => p.ruleId));
  const evidenceByRule = new Set(
    input.report.evidence.filter((e: RuleVerificationEvidence) => e.exitCode !== null).map((e) => e.ruleId),
  );
  const repairs = input.repairs ?? [];

  const falsePositives = rules.filter(
    (r) => r.status === "VERIFIED" && !input.report.evidence.some((e) => e.ruleId === r.ruleId && e.verifiedAt),
  ).length;

  return {
    domain_rules_detected: rules.length,
    domain_rules_explicit: rules.filter((r) => r.origin === "EXPLICIT").length,
    domain_rules_inferred: rules.filter((r) => r.origin === "INFERRED").length,
    domain_rules_verified: rules.filter((r) => r.status === "VERIFIED").length,
    domain_rules_failed: rules.filter((r) => r.status === "FAILED").length,
    critical_rules_verified: rules.filter((r) => r.severity === "CRITICAL" && r.status === "VERIFIED").length,
    high_rules_verified: rules.filter((r) => r.severity === "HIGH" && r.status === "VERIFIED").length,
    rule_verification_rate: input.report.coverage.ruleCoverage,
    rule_repair_success_rate: rate(repairs.filter((r) => r.success).length, repairs.length),
    rule_false_positive_rate: rate(falsePositives, rules.length),
    rules_without_tests: rules.filter((r) => !withTests.has(r.ruleId)).length,
    rules_without_implementation: rules.filter((r) => !implemented.has(r.ruleId)).length,
    rules_in_database: rules.filter((r) => r.enforcement === "DATABASE" || r.enforcement === "DATABASE_AND_BACKEND").length,
    rules_in_backend: rules.filter((r) => r.enforcement !== "FRONTEND" && r.enforcement !== "DATABASE").length,
    rules_with_evidence: evidenceByRule.size,
    requirements_without_rule_mapping: (input.requirementIds ?? []).filter((r) => !mapped.has(r)).length,
  };
}
