/**
 * NEXORA EXECUTION ENGINE V1 — ORQUESTRADOR.
 *
 * Contract → Codegen → Validate → Install → Migration → Typecheck → Build →
 * Test → Repair → Runtime → Smoke → Quality Gate V2 → Deploy.
 *
 * Nenhum estágio pode declarar sucesso sem evidência real. Quando o runtime
 * hospedeiro não permite processos, as etapas de processo ficam
 * UNSUPPORTED_ENVIRONMENT — e o aplicativo NÃO é aprovado por execução.
 */
import type { ApplicationContract } from "./contract";
import {
  newTraceId,
  recordExecutionStep,
  step,
  type ExecutionContextIds,
  type ExecutionStepResult,
} from "./execution-record.server";
import { ExecutionSandbox, parseDiagnostics, sandboxCapability, type GeneratedProjectFile } from "./execution-sandbox.server";
import { runApplicationMigrations, type MigrationOutcome } from "./migration-runner.server";
import { runContractTests, type TestRunOutcome } from "./test-runner.server";
import { repairGeneratedProject, type RepairResult } from "./repair-agent.server";
import { runQualityGateV2, type QualityGateV2Report } from "./quality-gate-v2.server";
import { startRuntimeHost, runSmokeTests, type RuntimeHandle, type SmokeResult } from "./runtime-host.server";

export const MAX_REPAIR_ATTEMPTS = 3;

export type DeploymentState = "DEPLOY_PENDING" | "DEPLOYING" | "DEPLOYED" | "DEPLOY_FAILED";

export type ApplicationExecutionResult = {
  executionId: string;
  traceId: string;
  attempts: number;
  steps: ExecutionStepResult[];
  repairs: RepairResult[];
  migration: MigrationOutcome | null;
  tests: TestRunOutcome | null;
  runtime: { runtimeId: string; status: RuntimeHandle["status"]; url: string | null; healthStatus: RuntimeHandle["healthStatus"] } | null;
  smoke: SmokeResult | null;
  gate: QualityGateV2Report;
  approved: boolean;
  executionVerified: boolean;
  deployment: { state: DeploymentState; url: string | null; reason: string };
  files: GeneratedProjectFile[];
  sandboxAvailable: boolean;
};

export type ExecutionOptions = {
  /** Executa migrations reais no banco (padrão: true quando há projectId real). */
  executeMigrations?: boolean;
  /** Executa testes reais de banco (padrão: igual a executeMigrations). */
  executeTests?: boolean;
  /** Executa install/typecheck/build/runtime no sandbox (padrão: auto por capability). */
  executeSandbox?: boolean;
  /** Injeta falha controlada para validar o Repair Loop (teste de falha intencional). */
  injectFailure?: (files: GeneratedProjectFile[]) => GeneratedProjectFile[];
  userId?: string | null;
  keepRuntime?: boolean;
};

async function runSandboxStages(
  sandbox: ExecutionSandbox,
  ids: ExecutionContextIds,
  files: GeneratedProjectFile[],
): Promise<ExecutionStepResult[]> {
  const steps: ExecutionStepResult[] = [];
  await sandbox.writeGeneratedFiles(files);

  const install = await sandbox.installDependencies();
  steps.push(
    step("install", install.unsupported ? "UNSUPPORTED_ENVIRONMENT" : install.exitCode === 0 ? "PASSED" : "FAILED", {
      command: install.command,
      exitCode: install.exitCode,
      stdout: install.stdout,
      stderr: install.stderr,
      diagnostics: install.exitCode === 0 ? [] : parseDiagnostics(`${install.stdout}\n${install.stderr}`, "CONFIG_ERROR"),
    }),
  );
  if (install.unsupported || install.exitCode !== 0) return steps;

  const tc = await sandbox.typecheck();
  steps.push(
    step("typecheck", tc.exitCode === 0 ? "PASSED" : "FAILED", {
      command: tc.command,
      exitCode: tc.exitCode,
      stdout: tc.stdout,
      stderr: tc.stderr,
      diagnostics: tc.exitCode === 0 ? [] : parseDiagnostics(`${tc.stdout}\n${tc.stderr}`, "TYPE_ERROR"),
    }),
  );
  if (tc.exitCode !== 0) return steps;

  const build = await sandbox.build();
  steps.push(
    step("build", build.exitCode === 0 ? "PASSED" : "FAILED", {
      command: build.command,
      exitCode: build.exitCode,
      stdout: build.stdout,
      stderr: build.stderr,
      diagnostics: build.exitCode === 0 ? [] : parseDiagnostics(`${build.stdout}\n${build.stderr}`, "BUILD_ERROR"),
    }),
  );
  return steps;
}

export async function runApplicationExecution(
  contract: ApplicationContract,
  files: GeneratedProjectFile[],
  options: ExecutionOptions = {},
): Promise<ApplicationExecutionResult> {
  const traceId = contract.metadata.traceId || newTraceId();
  const executionId = newTraceId("run");
  const cap = await sandboxCapability();
  const useSandbox = options.executeSandbox ?? cap.available;
  const isRealProject = contract.metadata.projectId && !["unknown", "test", ""].includes(contract.metadata.projectId);
  const executeMigrations = options.executeMigrations ?? Boolean(isRealProject);
  const executeTests = options.executeTests ?? executeMigrations;

  let workingFiles = options.injectFailure ? options.injectFailure(files) : files;

  const steps: ExecutionStepResult[] = [];
  const repairs: RepairResult[] = [];
  let migration: MigrationOutcome | null = null;
  let tests: TestRunOutcome | null = null;
  let runtime: ApplicationExecutionResult["runtime"] = null;
  let smoke: SmokeResult | null = null;
  let attempts = 0;

  const ids = (attempt: number): ExecutionContextIds => ({
    executionId,
    traceId,
    applicationId: contract.metadata.applicationId,
    projectId: contract.metadata.projectId,
    attempt,
    userId: options.userId ?? null,
  });

  // ── Contract + validação estática do projeto gerado ──────────────────────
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

  // ── Loop real de execução + reparação (máx. 3 tentativas) ────────────────
  for (let attempt = 1; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
    attempts = attempt;
    const attemptSteps: ExecutionStepResult[] = [];

    if (useSandbox) {
      const sandbox = new ExecutionSandbox({ executionId, applicationId: contract.metadata.applicationId });
      const workspace = await sandbox.createWorkspace();
      if (!workspace) {
        attemptSteps.push(step("install", "UNSUPPORTED_ENVIRONMENT", { stderr: cap.reason }));
      } else {
        attemptSteps.push(...(await runSandboxStages(sandbox, ids(attempt), workingFiles)));
        const buildOk = attemptSteps.find((s) => s.stage === "build")?.status === "PASSED";
        if (buildOk) {
          const handle = await startRuntimeHost(contract, sandbox);
          runtime = { runtimeId: handle.runtimeId, status: handle.status, url: handle.url, healthStatus: handle.healthStatus };
          attemptSteps.push(
            step("runtime", handle.status === "RUNNING" ? "PASSED" : handle.status === "UNAVAILABLE" ? "UNSUPPORTED_ENVIRONMENT" : "FAILED", {
              stdout: handle.logs.slice(-20).join("\n"),
              stderr: handle.status === "RUNNING" ? "" : `runtime ${handle.status}`,
            }),
          );
          if (handle.status === "RUNNING") {
            smoke = await runSmokeTests(contract, handle);
            attemptSteps.push(
              step("smoke", smoke.status === "PASSED" ? "PASSED" : smoke.status === "UNSUPPORTED_ENVIRONMENT" ? "UNSUPPORTED_ENVIRONMENT" : "FAILED", {
                stdout: JSON.stringify(smoke.checks),
                stderr: smoke.applicationIsRunning ? "" : "APPLICATION_IS_RUNNING=false",
              }),
            );
          }
          if (!options.keepRuntime) await handle.stop();
        }
        await sandbox.destroy();
      }
      for (const s of attemptSteps) await recordExecutionStep(ids(attempt), s);
    } else {
      const unsupported = step("install", "UNSUPPORTED_ENVIRONMENT", { stderr: cap.reason });
      attemptSteps.push(unsupported);
      await recordExecutionStep(ids(attempt), unsupported);
    }

    // Banco real: migrations + testes executáveis (independem do sandbox de processo).
    const mig = await runApplicationMigrations(contract, ids(attempt), { execute: executeMigrations });
    migration = mig.outcome;
    attemptSteps.push(mig.step);

    if (mig.outcome.status === "APPLIED" || mig.outcome.status === "ALREADY_APPLIED") {
      const testRun = await runContractTests(contract, ids(attempt), { execute: executeTests });
      tests = testRun.outcome;
      attemptSteps.push(testRun.step);
    } else if (mig.outcome.status === "SKIPPED") {
      const skipped = step("test", "SKIPPED", { stdout: "testes de banco dependem da migration" });
      attemptSteps.push(skipped);
    }

    steps.push(...attemptSteps);

    const failing = attemptSteps.filter((s) => s.status === "FAILED");
    if (!failing.length) break;

    if (attempt === MAX_REPAIR_ATTEMPTS) break;

    const worst = failing[0]!;
    const repair = repairGeneratedProject({
      contract,
      files: workingFiles,
      stage: worst.stage,
      command: worst.command ?? "",
      exitCode: worst.exitCode ?? null,
      stdout: worst.stdout ?? "",
      stderr: worst.stderr ?? "",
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

  // ── Quality Gate V2 (STATIC + EXECUTION) ─────────────────────────────────
  const gate = runQualityGateV2({ contract, steps, files: workingFiles });
  const gateStep = step("quality_gate", gate.approved ? "PASSED" : "FAILED", {
    stdout: `static=${gate.staticOk} execution=${gate.executionVerified}`,
    stderr: [...gate.errors, ...gate.unverified.map((u) => `UNVERIFIED:${u}`)].join(" | "),
  });
  steps.push(gateStep);
  await recordExecutionStep(ids(attempts), gateStep);

  // ── Deploy real ──────────────────────────────────────────────────────────
  const deployReady =
    gate.approved && runtime?.status === "RUNNING" && runtime.healthStatus === "PASS" && smoke?.status === "PASSED";
  const deployment: ApplicationExecutionResult["deployment"] = deployReady
    ? { state: "DEPLOYED", url: runtime!.url, reason: "runtime saudável e smoke test aprovado" }
    : {
        state: gate.approved ? "DEPLOY_PENDING" : "DEPLOY_FAILED",
        url: null,
        reason: gate.approved
          ? "aguardando runtime real com health check e smoke test aprovados"
          : [...gate.errors, ...gate.unverified.map((u) => `UNVERIFIED:${u}`)].join(" | ") || "execução não verificada",
      };
  const deployStep = step("deploy", deployment.state === "DEPLOYED" ? "PASSED" : "FAILED", {
    stdout: deployment.state,
    stderr: deployment.reason,
  });
  steps.push(deployStep);
  await recordExecutionStep(ids(attempts), deployStep);

  return {
    executionId,
    traceId,
    attempts,
    steps,
    repairs,
    migration,
    tests,
    runtime,
    smoke,
    gate,
    approved: gate.approved,
    executionVerified: gate.executionVerified,
    deployment,
    files: workingFiles,
    sandboxAvailable: cap.available,
  };
}
