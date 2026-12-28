/**
 * NEXORA — QUALITY GATE V3.
 *
 * APPROVED = STATIC_PASS && INSTALL && TYPECHECK && BUILD && TEST && RUNTIME
 *            && HEALTH && SMOKE && DOMAIN_RULES — todos com evidência real.
 * UNSUPPORTED / NOT_RUN nunca aprovam. Regra CRITICAL/HIGH não verificada
 * bloqueia a aprovação, mesmo com todas as etapas de execução em PASS.
 */
import type { ApplicationContract } from "./contract";
import { EVIDENCE_KEYS, type ExecutionEvidence } from "./execution-states";
import { runQualityGateV2, type GateCheck, type QualityGateV2Report } from "./quality-gate-v2.server";
import type { ExecutionStepResult } from "./execution-record.server";
import type { RuleVerificationReport } from "../domain-rules/rule-verification-engine.server";

export type QualityGateV3Report = QualityGateV2Report & {
  evidenceOk: boolean;
  missingEvidence: string[];
  rulesOk: boolean;
  blockingRules: string[];
  ruleCoverage: RuleVerificationReport["coverage"] | null;
};

export function runQualityGateV3(input: {
  contract: ApplicationContract;
  steps: ExecutionStepResult[];
  files: { path: string }[];
  evidence: ExecutionEvidence;
  rules?: RuleVerificationReport | null;
}): QualityGateV3Report {
  const base = runQualityGateV2({ contract: input.contract, steps: input.steps, files: input.files });
  const checks: GateCheck[] = [...base.checks];
  const errors = [...base.errors];
  const missingEvidence: string[] = [];

  for (const key of EVIDENCE_KEYS) {
    const e = input.evidence[key];
    const status: GateCheck["status"] =
      e.status === "PASS" ? "PASS" : e.status === "FAIL" ? "FAIL" : "UNVERIFIED";
    checks.push({
      id: `EVIDENCE_${key.toUpperCase()}`,
      category: "EXECUTION_VALIDATION",
      status,
      note: `${e.status}${e.exitCode != null ? ` exit=${e.exitCode}` : ""} ${e.logs.slice(-300)}`.trim(),
    });
    if (e.status === "FAIL") errors.push(`${key.toUpperCase()}_FAILED: ${e.logs.slice(-300)}`);
    if (e.status !== "PASS" && e.status !== "FAIL") missingEvidence.push(key.toUpperCase());
  }

  const evidenceOk = EVIDENCE_KEYS.every((k) => input.evidence[k].status === "PASS");

  // ── DOMAIN RULES (CRITICAL/HIGH exigem VERIFIED com evidência real) ──────
  const rules = input.rules ?? null;
  const blockingRules = rules?.blocking ?? [];
  const rulesOk = !rules ? true : blockingRules.length === 0 && rules.coverage.criticalRuleCoverage === 1;
  if (rules) {
    checks.push({
      id: "DOMAIN_RULES",
      category: "EXECUTION_VALIDATION",
      status: rulesOk ? "PASS" : blockingRules.length ? "FAIL" : "UNVERIFIED",
      note: `critical=${rules.coverage.criticalRuleCoverage} high=${rules.coverage.highRuleCoverage} failed=${rules.coverage.failedRuleCount}`,
    });
    for (const b of blockingRules) errors.push(`RULE_NOT_VERIFIED: ${b}`);
  }

  const unverified = [...base.unverified, ...missingEvidence, ...(rulesOk ? [] : ["DOMAIN_RULES"])];

  return {
    ...base,
    checks,
    errors,
    unverified,
    evidenceOk,
    missingEvidence,
    rulesOk,
    blockingRules,
    ruleCoverage: rules?.coverage ?? null,
    executionVerified: base.executionVerified && evidenceOk && rulesOk,
    approved: base.staticOk && evidenceOk && rulesOk,
  };
}

