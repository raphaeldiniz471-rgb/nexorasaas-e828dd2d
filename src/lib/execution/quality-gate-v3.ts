/**
 * NEXORA — QUALITY GATE V3.
 *
 * APPROVED = STATIC_PASS && INSTALL && TYPECHECK && BUILD && TEST && RUNTIME
 *            && HEALTH && SMOKE — todos com evidência real (PASS).
 * UNSUPPORTED / NOT_RUN nunca aprovam.
 */
import type { ApplicationContract } from "./contract";
import { EVIDENCE_KEYS, type ExecutionEvidence } from "./execution-states";
import { runQualityGateV2, type GateCheck, type QualityGateV2Report } from "./quality-gate-v2.server";
import type { ExecutionStepResult } from "./execution-record.server";

export type QualityGateV3Report = QualityGateV2Report & {
  evidenceOk: boolean;
  missingEvidence: string[];
};

export function runQualityGateV3(input: {
  contract: ApplicationContract;
  steps: ExecutionStepResult[];
  files: { path: string }[];
  evidence: ExecutionEvidence;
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
  const unverified = [...base.unverified, ...missingEvidence];

  return {
    ...base,
    checks,
    errors,
    unverified,
    evidenceOk,
    missingEvidence,
    executionVerified: base.executionVerified && evidenceOk,
    approved: base.staticOk && evidenceOk,
  };
}
