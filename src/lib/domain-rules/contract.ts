/**
 * NEXORA — DOMAIN RULES CONTRACT v1.
 *
 * Separação formal entre REQUIREMENT → RULE → IMPLEMENTATION → VERIFICATION.
 * Uma regra existir NÃO significa implementada. Estar implementada NÃO
 * significa verificada. Só há VERIFIED com evidência de execução real.
 */
import type { Confidence, SourceTrace } from "../requirements/contract";

export const DOMAIN_RULES_CONTRACT_VERSION = "domain-rules.v1" as const;

export type RuleCategory =
  | "VALIDATION"
  | "BUSINESS_LOGIC"
  | "STATE_TRANSITION"
  | "AUTHORIZATION"
  | "CONSISTENCY"
  | "UNIQUENESS"
  | "TEMPORAL"
  | "CALCULATION"
  | "DEPENDENCY"
  | "SIDE_EFFECT"
  | "INVARIANT"
  | "CONCURRENCY";

export type RuleSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
export type EnforcementLayer = "DATABASE" | "BACKEND" | "FRONTEND" | "DATABASE_AND_BACKEND";
export type RuleOrigin = "EXPLICIT" | "INFERRED";

/** Ciclo de vida da regra. VERIFIED exige evidência real. */
export type RuleStatus =
  | "DETECTED"
  | "COMPILED"
  | "IMPLEMENTED"
  | "TESTED"
  | "VERIFIED"
  | "FAILED"
  | "NOT_EXECUTED"
  | "UNSUPPORTED";

export type RuleVerificationSpec = {
  required: boolean;
  strategy: "sql_test" | "property_test" | "concurrency_test" | "manual" | "none";
  testIds: string[];
};

export type DomainRule = {
  ruleId: string; // RULE-001
  name: string; // snake_case, estável
  description: string;
  category: RuleCategory;
  severity: RuleSeverity;
  priority: number;
  status: RuleStatus;
  origin: RuleOrigin;
  sourceRequirements: string[]; // REQ-XXX
  entities: string[];
  fields: string[];
  actors: string[];
  trigger: string;
  conditions: string[];
  action: string;
  invariants: string[];
  enforcement: EnforcementLayer;
  verification: RuleVerificationSpec;
  confidence: Confidence;
  sourceTrace: SourceTrace;
};

export type DomainInvariant = {
  invariantId: string;
  expression: string;
  entities: string[];
  enforcement: EnforcementLayer;
  severity: RuleSeverity;
  verification: RuleVerificationSpec;
  ruleId: string;
};

export type StateTransition = {
  from: string;
  to: string;
  allowedRoles: string[];
  conditions: string[];
  sideEffects: string[];
  validation: string[];
};

export type DomainStateMachine = {
  entity: string;
  field: string;
  states: string[];
  initial: string;
  transitions: StateTransition[];
  forbiddenTransitions: { from: string; to: string; reason: string }[];
  ruleId: string;
};

export type AuthorizationRule = {
  authId: string;
  actor: string;
  resource: string;
  action: "read" | "create" | "update" | "delete" | "manage";
  conditions: string[];
  effect: "ALLOW" | "DENY";
  enforcement: EnforcementLayer;
  ruleId: string;
};

export type ValidationRule = {
  validationId: string;
  entity: string;
  field: string;
  constraint: string;
  enforcement: EnforcementLayer;
  ruleId: string;
};

export type ConsistencyRule = {
  consistencyId: string;
  description: string;
  entities: string[];
  expression: string;
  enforcement: EnforcementLayer;
  ruleId: string;
};

export type TemporalRule = {
  temporalId: string;
  entity: string;
  start: string;
  end: string | null;
  timezone: string;
  interval: string | null;
  constraints: string[];
  conflictPolicy: "FORBID_OVERLAP" | "ALLOW_OVERLAP" | "QUEUE";
  ruleId: string;
};

export type CalculationRule = {
  calculationId: string;
  formula: string;
  inputs: string[];
  outputs: string[];
  rounding: "half_up" | "none";
  currency: string | null;
  constraints: string[];
  ruleId: string;
};

export type DependencyRule = {
  dependencyId: string;
  description: string;
  preconditions: string[];
  dependencies: string[];
  blockingConditions: string[];
  ruleId: string;
};

export type SideEffectRule = {
  sideEffectId: string;
  trigger: string;
  sideEffect: string;
  target: string;
  transactionBoundary: "ATOMIC" | "EVENTUAL";
  failureBehavior: string;
  ruleId: string;
};

export type VerificationRequirement = {
  requirementId: string; // ex.: tenant_isolation_required
  ruleId: string;
  description: string;
  mandatory: boolean;
};

export type DomainRulesMetadata = {
  contractVersion: typeof DOMAIN_RULES_CONTRACT_VERSION;
  generatedAt: string;
  traceId: string;
  prompt: string;
  engine: "deterministic" | "llm+deterministic";
  durationMs: number;
};

export type DomainRulesContract = {
  metadata: DomainRulesMetadata;
  rules: DomainRule[];
  invariants: DomainInvariant[];
  stateMachines: DomainStateMachine[];
  authorizationRules: AuthorizationRule[];
  validationRules: ValidationRule[];
  consistencyRules: ConsistencyRule[];
  sideEffects: SideEffectRule[];
  temporalRules: TemporalRule[];
  calculationRules: CalculationRule[];
  dependencyRules: DependencyRule[];
  dependencies: { ruleId: string; dependsOn: string[] }[];
  verificationRequirements: VerificationRequirement[];
};

/** Evidência de execução real de uma regra. Sem ela não existe VERIFIED. */
export type RuleVerificationEvidence = {
  ruleId: string;
  executionId: string;
  testId: string;
  status: "VERIFIED" | "FAILED" | "NOT_EXECUTED" | "UNSUPPORTED";
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  diagnostics: string[];
  verifiedAt: string | null;
};

export type RuleTestKind = "positive" | "negative" | "property" | "concurrency";

export type RuleTest = {
  testId: string; // TEST-001
  ruleId: string;
  kind: RuleTestKind;
  description: string;
  sql: string;
  expect: "success" | "exception";
};

export type RuleImplementationPlan = {
  ruleId: string;
  database: string[]; // statements emitidos por emitters conhecidos
  backend: string[]; // guardas declarativas
  frontend: string[];
  tests: string[]; // testIds
  implemented: boolean;
  reason: string;
};

export const CRITICAL_SEVERITIES: RuleSeverity[] = ["CRITICAL", "HIGH"];

export function ruleIdFactory(start = 0) {
  let n = start;
  return () => `RULE-${String(++n).padStart(3, "0")}`;
}

export function testIdFactory(start = 0) {
  let n = start;
  return () => `TEST-${String(++n).padStart(3, "0")}`;
}

export function emptyDomainRulesContract(meta?: Partial<DomainRulesMetadata>): DomainRulesContract {
  return {
    metadata: {
      contractVersion: DOMAIN_RULES_CONTRACT_VERSION,
      generatedAt: new Date().toISOString(),
      traceId: meta?.traceId ?? "trace_unknown",
      prompt: meta?.prompt ?? "",
      engine: meta?.engine ?? "deterministic",
      durationMs: meta?.durationMs ?? 0,
    },
    rules: [],
    invariants: [],
    stateMachines: [],
    authorizationRules: [],
    validationRules: [],
    consistencyRules: [],
    sideEffects: [],
    temporalRules: [],
    calculationRules: [],
    dependencyRules: [],
    dependencies: [],
    verificationRequirements: [],
  };
}
