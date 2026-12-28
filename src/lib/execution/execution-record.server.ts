/**
 * NEXORA EXECUTION ENGINE V1 — EXECUTION RECORD.
 * Persiste cada etapa real de execução. Trace real por execução — nunca
 * "dummy-trace-id".
 */
export type ExecutionStage =
  | "contract"
  | "codegen"
  | "validate_project"
  | "install"
  | "migration"
  | "typecheck"
  | "build"
  | "test"
  | "repair"
  | "runtime"
  | "smoke"
  | "quality_gate"
  | "deploy";

export type ExecutionStatus =
  | "PENDING"
  | "RUNNING"
  | "PASSED"
  | "FAILED"
  | "SKIPPED"
  | "UNSUPPORTED_ENVIRONMENT";

export type ExecutionDiagnostic = {
  file?: string;
  line?: number;
  column?: number;
  code?: string;
  message: string;
  stack?: string;
  category:
    | "SPEC_ERROR"
    | "CODEGEN_ERROR"
    | "TYPE_ERROR"
    | "BUILD_ERROR"
    | "RUNTIME_ERROR"
    | "DATABASE_ERROR"
    | "API_ERROR"
    | "TEST_ERROR"
    | "CONFIG_ERROR";
};

export type ExecutionStepResult = {
  stage: ExecutionStage;
  status: ExecutionStatus;
  command?: string;
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  diagnostics: ExecutionDiagnostic[];
  startedAt: string;
  finishedAt: string;
  durationMs: number;
};

export type ExecutionContextIds = {
  executionId: string;
  traceId: string;
  applicationId: string;
  projectId: string;
  attempt: number;
  userId?: string | null;
};

export function newTraceId(prefix = "exec"): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

const MAX_LOG = 8000;
const trim = (s?: string) => (s ? s.slice(-MAX_LOG) : null);

/** Grava a etapa. Falha de persistência nunca converte execução em sucesso. */
export async function recordExecutionStep(ids: ExecutionContextIds, step: ExecutionStepResult): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("application_executions").insert({
      application_id: ids.applicationId,
      project_id: ids.projectId,
      user_id: ids.userId ?? null,
      trace_id: ids.traceId,
      attempt: ids.attempt,
      stage: step.stage,
      status: step.status,
      command: step.command ?? null,
      exit_code: step.exitCode ?? null,
      stdout: trim(step.stdout),
      stderr: trim(step.stderr),
      diagnostics: step.diagnostics,
      started_at: step.startedAt,
      finished_at: step.finishedAt,
    } as any);
  } catch {
    /* observabilidade best-effort; o status real vem do resultado da etapa */
  }
}

export function step(
  stage: ExecutionStage,
  status: ExecutionStatus,
  extra: Partial<ExecutionStepResult> = {},
  startedAt = new Date().toISOString(),
): ExecutionStepResult {
  const finishedAt = new Date().toISOString();
  return {
    stage,
    status,
    diagnostics: [],
    startedAt,
    finishedAt,
    durationMs: Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt)),
    ...extra,
  };
}
