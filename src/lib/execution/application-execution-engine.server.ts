/**
 * NEXORA EXECUTION WORKER V2 — CONTROL PLANE (Cloudflare Worker).
 *
 * Este módulo NÃO executa processos. Ele apenas:
 *   createExecution → enqueueExecution → awaitExecution → processResult →
 *   invokeRepair → retry → finalize.
 *
 * A execução real (install/typecheck/build/runtime/health/smoke) acontece no
 * Node Execution Worker (workers/execution-worker). Migrations e testes de
 * banco continuam no control plane (HTTP/Supabase, sem processos).
 *
 * Nada aqui converte limitação de ambiente em sucesso:
 * UNSUPPORTED_ENVIRONMENT e EXECUTION_UNAVAILABLE nunca aprovam nem fazem deploy.
 */
import type { ApplicationContract } from "./contract";
import {
  newTraceId,
  recordExecutionStep,
  step,
  type ExecutionContextIds,
  type ExecutionStepResult,
} from "./execution-record.server";
import type { GeneratedProjectFile } from "./execution-sandbox.server";
import { runApplicationMigrations, type MigrationOutcome } from "./migration-runner.server";
import { runContractTests, type TestRunOutcome } from "./test-runner.server";
import { repairGeneratedProject, type RepairResult } from "./repair-agent.server";
import { runQualityGateV3, type QualityGateV3Report } from "./quality-gate-v3";
import {
  awaitExecution,
  emitExecutionEvent,
  enqueueExecution,
  executionPlaneEnabled,
  type ExecutionJob,
} from "./execution-queue.server";
import {
  emptyEvidence,
  type ApplicationExecutionState,
  type EvidenceEntry,
  type ExecutionEvidence,
  type WorkerExecutionReport,
} from "./execution-states";

export const MAX_REPAIR_ATTEMPTS = 3;

export type DeploymentState = "DEPLOY_PENDING" | "DEPLOYING" | "DEPLOYED" | "DEPLOY_FAILED" | "WAITING_EXECUTION";

export type ApplicationExecutionResult = {
  executionId: string;
  traceId: string;
  state: ApplicationExecutionState;
  attempts: number;
  steps: ExecutionStepResult[];
  repairs: RepairResult[];
  migration: MigrationOutcome | null;
  tests: TestRunOutcome | null;
  evidence: ExecutionEvidence;
  runtime: { runtimeId: string; status: string; url: string | null; healthStatus: "PASS" | "FAIL" | "UNKNOWN" } | null;
  smoke: { status: string; checks: unknown } | null;
  gate: QualityGateV3Report;
  rules: import("../domain-rules/rule-verification-engine.server").RuleVerificationReport | null;
  approved: boolean;
  executionVerified: boolean;
  deployment: { state: DeploymentState; url: string | null; reason: string };
  files: GeneratedProjectFile[];
  executionPlaneAvailable: boolean;
};

export type ExecutionOptions = {
  executeMigrations?: boolean;
  executeTests?: boolean;
  /** Envia o job ao Execution Plane (padrão: habilitado quando há worker configurado). */
  executeRemote?: boolean;
  /** Tempo máximo de espera pelo Execution Worker (0 = não bloqueia; estado WAITING_EXECUTION). */
  awaitMs?: number;
  injectFailure?: (files: GeneratedProjectFile[]) => GeneratedProjectFile[];
  /** Verificação de regras de domínio (Domain Rules Agent V1). */
  rules?: import("../domain-rules/rule-verification-engine.server").RuleVerificationReport | null;
  /** SQL das Domain Rules aplicado junto da migration. */
  ruleSql?: string[];
  /** Verificação de regras executada após migration/testes (evidência real). */
  verifyRules?: (
    ctx: { migrationApplied: boolean },
  ) => Promise<import("../domain-rules/rule-verification-engine.server").RuleVerificationReport | null>;
  userId?: string | null;
};

const EVIDENCE_STAGE: Record<keyof ExecutionEvidence, ExecutionStepResult["stage"]> = {
  install: "install",
  typecheck: "typecheck",
  build: "build",
  tests: "test",
  runtime: "runtime",
  health: "runtime",
  smoke: "smoke",
};

function evidenceToSteps(evidence: ExecutionEvidence): ExecutionStepResult[] {
  const out: ExecutionStepResult[] = [];
  for (const key of Object.keys(evidence) as (keyof ExecutionEvidence)[]) {
    if (key === "health") continue; // health é reportado junto do runtime
    const e: EvidenceEntry = evidence[key];
    const status =
      e.status === "PASS"
        ? "PASSED"
        : e.status === "FAIL"
          ? "FAILED"
          : e.status === "SKIPPED"
            ? "SKIPPED"
            : e.status === "UNSUPPORTED"
              ? "UNSUPPORTED_ENVIRONMENT"
              : "PENDING";
    out.push(
      step(EVIDENCE_STAGE[key], status as ExecutionStepResult["status"], {
        command: e.command,
        exitCode: e.exitCode,
        stdout: e.logs,
        stderr: e.status === "FAIL" ? e.logs : "",
        diagnostics: (e.diagnostics ?? []).map((d) => ({
          file: d.file,
          line: d.line,
          column: d.column,
          code: d.code,
          message: d.message,
          category: key === "typecheck" ? ("TYPE_ERROR" as const) : ("BUILD_ERROR" as const),
        })),
      }),
    );
  }
  return out;
}

/** Estado derivado do job + evidências (nunca otimista). */
function deriveState(job: ExecutionJob | null, report: WorkerExecutionReport | null, approved: boolean): ApplicationExecutionState {
  if (!job) return "WAITING_EXECUTION";
  if (!report) {
    if (job.status === "QUEUED") return "QUEUED";
    if (job.status === "CLAIMED" || job.status === "RUNNING") return "EXECUTING";
    if (job.status === "UNSUPPORTED") return "UNSUPPORTED_ENVIRONMENT";
    return "WAITING_EXECUTION";
  }
  if (report.status === "UNSUPPORTED") return "UNSUPPORTED_ENVIRONMENT";
  if (report.status === "FAILED") return "FAILED";
  return approved ? "SUCCEEDED" : "FAILED";
}

export async function runApplicationExecution(
  contract: ApplicationContract,
  files: GeneratedProjectFile[],
  options: ExecutionOptions = {},
): Promise<ApplicationExecutionResult> {
  const traceId = contract.metadata.traceId || newTraceId();
  const baseExecutionId = newTraceId("run");
  const remoteEnabled = options.executeRemote ?? executionPlaneEnabled();
  const awaitMs = options.awaitMs ?? (remoteEnabled ? 15 * 60_000 : 0);
  const isRealProject = contract.metadata.projectId && !["unknown", "test", ""].includes(contract.metadata.projectId);
  const executeMigrations = options.executeMigrations ?? Boolean(isRealProject);
  const executeTests = options.executeTests ?? executeMigrations;

  let workingFiles = options.injectFailure ? options.injectFailure(files) : files;

  const steps: ExecutionStepResult[] = [];
  const repairs: RepairResult[] = [];
  let migration: MigrationOutcome | null = null;
  let tests: TestRunOutcome | null = null;
  let evidence: ExecutionEvidence = emptyEvidence(remoteEnabled ? "NOT_RUN" : "UNSUPPORTED");
  let lastReport: WorkerExecutionReport | null = null;
  let lastJob: ExecutionJob | null = null;
  let attempts = 0;
  let executionId = baseExecutionId;
  let ruleReport: import("../domain-rules/rule-verification-engine.server").RuleVerificationReport | null =
    options.rules ?? null;

  const ids = (attempt: number): ExecutionContextIds => ({
    executionId,
    traceId,
    applicationId: contract.metadata.applicationId,
    projectId: contract.metadata.projectId,
    attempt,
    userId: options.userId ?? null,
  });

  // ── CREATED: contrato + validação estática ───────────────────────────────
  const contractStep = step("contract", "PASSED", {
    stdout: `contract v${contract.version} entities=${contract.entities.length} routes=${contract.routes.length}`,
  });
  steps.push(contractStep);
  await recordExecutionStep(ids(1), contractStep);

  const hasPkg = workingFiles.some((f) => f.path === "package.json");
  const hasEntry = workingFiles.some((f) => /^src\//.test(f.path));
  const validateStep = step("validate_project", hasPkg && hasEntry ? "PASSED" : "FAILED", {
    stdout: `files=${workingFiles.length}`,
    stderr: hasPkg && hasEntry ? "" : "projeto gerado incompleto (package.json/src ausentes)",
    diagnostics: hasPkg && hasEntry ? [] : [{ message: "projeto gerado incompleto", category: "CODEGEN_ERROR" as const }],
  });
  steps.push(validateStep);
  await recordExecutionStep(ids(1), validateStep);

  // ── Loop: QUEUE → EXECUTION WORKER → REPAIR (máx. 3 tentativas) ──────────
  for (let attempt = 1; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
    attempts = attempt;
    executionId = `${baseExecutionId}_a${attempt}`;
    const attemptSteps: ExecutionStepResult[] = [];

    if (remoteEnabled) {
      const job = await enqueueExecution({
        executionId,
        contract,
        files: workingFiles,
        attempt,
        userId: options.userId ?? null,
      });
      lastJob = job;
      if (!job) {
        attemptSteps.push(step("install", "UNSUPPORTED_ENVIRONMENT", { stderr: "EXECUTION_UNAVAILABLE: fila indisponível" }));
        evidence = emptyEvidence("UNSUPPORTED");
      } else {
        await emitExecutionEvent({ executionId, traceId, stage: "queue", event: "EXECUTION_QUEUED", metadata: { attempt } });
        const finished = await awaitExecution(executionId, { timeoutMs: awaitMs });
        lastJob = finished ?? job;
        lastReport = finished?.result ?? null;
        if (!finished) {
          attemptSteps.push(step("install", "PENDING" as ExecutionStepResult["status"], { stderr: "WAITING_EXECUTION" }));
          evidence = emptyEvidence("NOT_RUN");
        } else if (finished.status === "UNSUPPORTED" || !lastReport) {
          attemptSteps.push(step("install", "UNSUPPORTED_ENVIRONMENT", { stderr: "EXECUTION_UNSUPPORTED" }));
          evidence = emptyEvidence("UNSUPPORTED");
        } else {
          evidence = lastReport.evidence;
          attemptSteps.push(...evidenceToSteps(evidence));
        }
      }
    } else {
      attemptSteps.push(
        step("install", "UNSUPPORTED_ENVIRONMENT", {
          stderr: "EXECUTION_PLANE_DISABLED: nenhum Node Execution Worker configurado",
        }),
      );
      evidence = emptyEvidence("UNSUPPORTED");
    }
    for (const s of attemptSteps) await recordExecutionStep(ids(attempt), s);

    // Banco real (control plane, sem processos)
    const mig = await runApplicationMigrations(contract, ids(attempt), {
      execute: executeMigrations,
      ...(options.ruleSql?.length ? { extraSql: options.ruleSql } : {}),
    });
    migration = mig.outcome;
    attemptSteps.push(mig.step);

    if (mig.outcome.status === "APPLIED" || mig.outcome.status === "ALREADY_APPLIED") {
      const testRun = await runContractTests(contract, ids(attempt), { execute: executeTests });
      tests = testRun.outcome;
      attemptSteps.push(testRun.step);
    } else if (mig.outcome.status === "SKIPPED") {
      attemptSteps.push(step("test", "SKIPPED", { stdout: "testes de banco dependem da migration" }));
    }

    // ── DOMAIN RULES: verificação real após o banco estar pronto ─────────
    if (options.verifyRules) {
      const applied = mig.outcome.status === "APPLIED" || mig.outcome.status === "ALREADY_APPLIED";
      ruleReport = await options.verifyRules({ migrationApplied: applied });
      if (ruleReport) {
        const rs = step("test", ruleReport.approved ? "PASSED" : "FAILED", {
          stdout: `domain rules: verified=${ruleReport.coverage.verifiedRules}/${ruleReport.coverage.totalRules} criticalCoverage=${ruleReport.coverage.criticalRuleCoverage}`,
          stderr: ruleReport.blocking.join(" | "),
        });
        attemptSteps.push(rs);
        await recordExecutionStep(ids(attempt), rs);
      }
    }

    steps.push(...attemptSteps);

    const failing = attemptSteps.filter((s) => s.status === "FAILED");
    if (!failing.length) break;
    if (attempt === MAX_REPAIR_ATTEMPTS) break;

    // ── REPAIRING ─────────────────────────────────────────────────────────
    const worst = failing[0]!;
    const repair = repairGeneratedProject({
      contract,
      files: workingFiles,
      stage: worst.stage,
      command: worst.command ?? "",
      exitCode: worst.exitCode ?? null,
      stdout: worst.stdout ?? "",
      stderr: lastReport?.failure?.stderr || worst.stderr || "",
      diagnostics: worst.diagnostics,
    });
    repairs.push(repair);
    const repairStep = step("repair", repair.repaired ? "PASSED" : "FAILED", {
      stdout: repair.explanation,
      stderr: repair.repaired ? "" : `sem patch determinístico para ${repair.classification}`,
      diagnostics: worst.diagnostics,
    });
    steps.push(repairStep);
    await recordExecutionStep(ids(attempt), repairStep);
    if (!repair.repaired) break;
    workingFiles = repair.files;
  }

  // ── QUALITY GATE V3 (estático + evidência real) ──────────────────────────
  const gate = runQualityGateV3({ contract, steps, files: workingFiles, evidence, rules: ruleReport });
  const gateStep = step("quality_gate", gate.approved ? "PASSED" : "FAILED", {
    stdout: `static=${gate.staticOk} evidence=${gate.evidenceOk} rules=${gate.rulesOk}`,
    stderr: [...gate.errors, ...gate.unverified.map((u) => `UNVERIFIED:${u}`)].join(" | "),
  });
  steps.push(gateStep);
  await recordExecutionStep(ids(attempts), gateStep);

  const runtime = lastReport?.runtime
    ? {
        runtimeId: `${executionId}_rt`,
        status: lastReport.runtime.status,
        url: lastReport.runtime.url,
        healthStatus: (evidence.health.status === "PASS" ? "PASS" : evidence.health.status === "FAIL" ? "FAIL" : "UNKNOWN") as
          | "PASS"
          | "FAIL"
          | "UNKNOWN",
      }
    : null;
  const smoke = evidence.smoke.status === "NOT_RUN" ? null : { status: evidence.smoke.status, checks: evidence.smoke.logs };

  // ── DEPLOY: só com aprovação por evidência ───────────────────────────────
  const deployReady = gate.approved && runtime?.status === "RUNNING" && evidence.health.status === "PASS" && evidence.smoke.status === "PASS";
  const waiting =
    remoteEnabled && !lastReport && (lastJob?.status === "QUEUED" || lastJob?.status === "CLAIMED" || lastJob?.status === "RUNNING");

  const deployment: ApplicationExecutionResult["deployment"] = deployReady
    ? { state: "DEPLOYED", url: runtime!.url, reason: "runtime saudável, health e smoke aprovados" }
    : waiting
      ? { state: "WAITING_EXECUTION", url: null, reason: "aplicativo gerado; validação de execução pendente" }
      : {
          state: "DEPLOY_FAILED",
          url: null,
          reason: [...gate.errors, ...gate.unverified.map((u) => `UNVERIFIED:${u}`)].join(" | ") || "execução não verificada",
        };
  const deployStep = step("deploy", deployment.state === "DEPLOYED" ? "PASSED" : "FAILED", {
    stdout: deployment.state,
    stderr: deployment.reason,
  });
  steps.push(deployStep);
  await recordExecutionStep(ids(attempts), deployStep);

  const state: ApplicationExecutionState = !remoteEnabled
    ? "UNSUPPORTED_ENVIRONMENT"
    : waiting
      ? "WAITING_EXECUTION"
      : deriveState(lastJob, lastReport, gate.approved);


  return {
    executionId,
    traceId,
    rules: ruleReport,
    state,
    attempts,
    steps,
    repairs,
    migration,
    tests,
    evidence,
    runtime,
    smoke,
    gate,
    approved: gate.approved,
    executionVerified: gate.executionVerified,
    deployment,
    files: workingFiles,
    executionPlaneAvailable: remoteEnabled,
  };
}
