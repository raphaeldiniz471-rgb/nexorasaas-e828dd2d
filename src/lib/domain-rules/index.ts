/**
 * NEXORA — DOMAIN RULES AGENT V1 (orquestração).
 *
 * Cadeia única: RequirementsContract → DomainRulesContract →
 * ApplicationContract.businessRules → SQL/Backend/Tests → Execution →
 * Evidence → VERIFIED.
 */
import type { RequirementsContract } from "../requirements/contract";
import type { ApplicationContract, ContractBusinessRule } from "../execution/contract";
import { buildDomainRulesContract } from "./domain-rules-agent.server";
import { normalizeDomainRules } from "./rule-normalizer.server";
import { validateDomainRules, type RuleValidationReport } from "./rule-validator.server";
import { planDomainRules, type RulePlan } from "./rule-planner.server";
import { compileDomainRules } from "./rule-compiler.server";
import { generateRuleTests } from "./rule-test-generator.server";
import type { DomainRulesContract, RuleImplementationPlan, RuleTest } from "./contract";

export * from "./contract";
export { buildDomainRulesContract } from "./domain-rules-agent.server";
export { normalizeDomainRules } from "./rule-normalizer.server";
export { validateDomainRules } from "./rule-validator.server";
export { planDomainRules } from "./rule-planner.server";
export { compileDomainRules } from "./rule-compiler.server";
export { generateRuleTests } from "./rule-test-generator.server";
export { diffDomainRules, invalidateEvidence } from "./rule-diff.server";
export {
  verifyDomainRules,
  createSupabaseRuleExecutor,
  isTrulyVerified,
  buildForensicTrace,
  type RuleExecutor,
  type RuleVerificationReport,
} from "./rule-verification-engine.server";
export { computeDomainRulesMetrics } from "./domain-rules-metrics.server";

export type DomainRulesPipelineResult = {
  contract: DomainRulesContract;
  validation: RuleValidationReport;
  plan: RulePlan;
  plans: RuleImplementationPlan[];
  sql: string[];
  tests: RuleTest[];
};

/** Detecta → normaliza → valida → planeja → compila → gera testes. */
export function runDomainRulesPipeline(input: {
  requirements: RequirementsContract;
  schema: string;
  traceId?: string;
  prompt?: string;
}): DomainRulesPipelineResult {
  const detected = buildDomainRulesContract({
    requirements: input.requirements,
    traceId: input.traceId,
    prompt: input.prompt,
  });
  const normalized = normalizeDomainRules(detected);
  const validation = validateDomainRules(
    normalized,
    input.requirements.entities.map((e) => e.name),
  );
  const plan = planDomainRules(
    normalized,
    input.requirements.requirements.map((r) => r.id),
  );
  const compiled = compileDomainRules(normalized, { schema: input.schema });
  const generated = generateRuleTests(compiled.contract, { schema: input.schema });
  const plans = compiled.plans.map((p) => ({
    ...p,
    tests: generated.contract.rules.find((r) => r.ruleId === p.ruleId)?.verification.testIds ?? [],
  }));

  return { contract: generated.contract, validation, plan, plans, sql: compiled.sql, tests: generated.tests };
}

/** Autoridade única: as regras entram no ApplicationContract existente. */
export function mergeDomainRulesIntoApplicationContract(
  appContract: ApplicationContract,
  rules: DomainRulesContract,
): ApplicationContract {
  const fromDomain: ContractBusinessRule[] = rules.rules.map((r) => ({
    id: r.ruleId,
    description: `${r.name}: ${r.description}`,
    enforcement:
      r.enforcement === "DATABASE" || r.enforcement === "DATABASE_AND_BACKEND"
        ? "database"
        : r.enforcement === "FRONTEND"
          ? "frontend"
          : "backend",
    implemented: r.status !== "DETECTED",
  }));
  const seen = new Set(fromDomain.map((r) => r.description));
  return {
    ...appContract,
    businessRules: [...fromDomain, ...appContract.businessRules.filter((r) => !seen.has(r.description))],
    tests: Array.from(new Set([...appContract.tests, ...rules.rules.map((r) => `rule:${r.name}`)])),
  };
}
