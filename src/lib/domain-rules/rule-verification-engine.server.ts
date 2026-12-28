/**
 * NEXORA — RULE VERIFICATION ENGINE.
 *
 * Rule → Implementation → Test → Execution → Evidence.
 * VERIFIED só existe com executionId, testId, exitCode e evidência real.
 * Ausência de executor = NOT_EXECUTED (nunca aprovação).
 */
import {
  type DomainRule,
  type DomainRulesContract,
  type RuleImplementationPlan,
  type RuleTest,
  type RuleVerificationEvidence,
} from "./contract";

export type RuleTestExecution = {
  exitCode: number;
  stdout: string;
  stderr: string;
  command: string;
  durationMs: number;
};

export type RuleExecutor = (test: RuleTest) => Promise<RuleTestExecution>;

export type RuleCoverage = {
  totalRules: number;
  executableRules: number;
  verifiedRules: number;
  failedRuleCount: number;
  unverifiedRuleCount: number;
  ruleCoverage: number;
  criticalRuleCoverage: number;
  highRuleCoverage: number;
};

export type RuleVerificationReport = {
  executionId: string;
  evidence: RuleVerificationEvidence[];
  statuses: Record<string, DomainRule["status"]>;
  coverage: RuleCoverage;
  contract: DomainRulesContract;
  blocking: string[];
  approved: boolean;
};

const rate = (n: number, d: number) => (d ? Number((n / d).toFixed(4)) : 1);

/** Executor real: aplica o SQL do teste no schema isolado do aplicativo. */
export function createSupabaseRuleExecutor(schema: string): RuleExecutor {
  return async (test) => {
    const startedAt = Date.now();
    const command = `sql:${schema}:${test.testId}`;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const res = await supabaseAdmin.rpc("nexora_apply_application_migration" as any, {
        _schema: schema,
        _sql: test.sql,
      } as any);
      if (res.error) throw new Error(res.error.message);
      return { exitCode: 0, stdout: "OK", stderr: "", command, durationMs: Date.now() - startedAt };
    } catch (e) {
      return {
        exitCode: 1,
        stdout: "",
        stderr: (e as Error).message,
        command,
        durationMs: Date.now() - startedAt,
      };
    }
  };
}

export async function verifyDomainRules(input: {
  contract: DomainRulesContract;
  tests: RuleTest[];
  plans?: RuleImplementationPlan[];
  executionId: string;
  executor?: RuleExecutor | null;
  supported?: boolean;
}): Promise<RuleVerificationReport> {
  const { contract, tests, executionId } = input;
  const supported = input.supported ?? Boolean(input.executor);
  const evidence: RuleVerificationEvidence[] = [];
  const plans = new Map((input.plans ?? []).map((p) => [p.ruleId, p]));

  for (const test of tests) {
    if (!supported || !input.executor) {
      evidence.push({
        ruleId: test.ruleId,
        executionId,
        testId: test.testId,
        status: supported ? "NOT_EXECUTED" : "UNSUPPORTED",
        command: "",
        exitCode: null,
        stdout: "",
        stderr: supported ? "executor indisponível" : "EXECUTION_UNSUPPORTED",
        durationMs: 0,
        diagnostics: [],
        verifiedAt: null,
      });
      continue;
    }
    const run = await input.executor(test);
    const expectedOk = test.expect === "success" ? run.exitCode === 0 : run.exitCode !== 0;
    evidence.push({
      ruleId: test.ruleId,
      executionId,
      testId: test.testId,
      status: expectedOk ? "VERIFIED" : "FAILED",
      command: run.command,
      exitCode: run.exitCode,
      stdout: run.stdout.slice(0, 4000),
      stderr: run.stderr.slice(0, 4000),
      durationMs: run.durationMs,
      diagnostics: expectedOk ? [] : [`${test.testId}(${test.kind}): ${run.stderr || "expectativa não satisfeita"}`],
      // Sem execução real não existe carimbo de verificação.
      verifiedAt: expectedOk ? new Date().toISOString() : null,
    });
  }

  const statuses: Record<string, DomainRule["status"]> = {};
  const rules = contract.rules.map((rule) => {
    const own = evidence.filter((e) => e.ruleId === rule.ruleId);
    const implemented = plans.get(rule.ruleId)?.implemented ?? rule.status !== "DETECTED";
    let status: DomainRule["status"];
    if (!own.length) status = implemented ? "IMPLEMENTED" : "DETECTED";
    else if (own.some((e) => e.status === "FAILED")) status = "FAILED";
    else if (own.some((e) => e.status === "UNSUPPORTED")) status = "UNSUPPORTED";
    else if (own.some((e) => e.status === "NOT_EXECUTED")) status = "NOT_EXECUTED";
    else status = isTrulyVerified(own) ? "VERIFIED" : "NOT_EXECUTED";
    statuses[rule.ruleId] = status;
    return { ...rule, status };
  });

  const executable = rules.filter((r) => r.verification.required);
  const critical = rules.filter((r) => r.severity === "CRITICAL");
  const high = rules.filter((r) => r.severity === "HIGH");
  const verified = (rs: DomainRule[]) => rs.filter((r) => r.status === "VERIFIED").length;

  const coverage: RuleCoverage = {
    totalRules: rules.length,
    executableRules: executable.length,
    verifiedRules: verified(rules),
    failedRuleCount: rules.filter((r) => r.status === "FAILED").length,
    unverifiedRuleCount: rules.filter((r) => r.status !== "VERIFIED").length,
    ruleCoverage: rate(verified(executable), executable.length),
    criticalRuleCoverage: rate(verified(critical), critical.length),
    highRuleCoverage: rate(verified(high), high.length),
  };

  const blocking = rules
    .filter((r) => (r.severity === "CRITICAL" || r.severity === "HIGH") && r.status !== "VERIFIED")
    .map((r) => `${r.ruleId}:${r.name}:${r.status}`);

  return {
    executionId,
    evidence,
    statuses,
    coverage,
    contract: { ...contract, rules },
    blocking,
    approved: blocking.length === 0 && coverage.criticalRuleCoverage === 1,
  };
}

/** Anti-false-positive: evidência incompleta nunca vira VERIFIED. */
export function isTrulyVerified(evidence: RuleVerificationEvidence[]): boolean {
  return (
    evidence.length > 0 &&
    evidence.every(
      (e) =>
        e.status === "VERIFIED" &&
        Boolean(e.executionId) &&
        Boolean(e.testId) &&
        e.exitCode !== null &&
        Boolean(e.verifiedAt) &&
        Boolean(e.command),
    )
  );
}

/** Trace forense: Prompt → REQ → RULE → TEST → EXECUTION → STATUS. */
export function buildForensicTrace(report: RuleVerificationReport) {
  return report.contract.rules.map((rule) => ({
    ruleId: rule.ruleId,
    name: rule.name,
    origin: rule.origin,
    requirements: rule.sourceRequirements,
    enforcement: rule.enforcement,
    tests: rule.verification.testIds,
    executions: report.evidence.filter((e) => e.ruleId === rule.ruleId).map((e) => e.executionId),
    status: rule.status,
  }));
}
