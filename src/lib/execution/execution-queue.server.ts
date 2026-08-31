/**
 * NEXORA EXECUTION WORKER V2 — FILA (CONTROL PLANE).
 *
 * O Cloudflare Worker apenas cria, observa e finaliza jobs. Nenhum processo
 * é iniciado aqui. A execução real acontece no Node Execution Worker.
 */
import type { ApplicationContract } from "./contract";
import type {
  ExecutionJobStatus,
  ExecutionLogEvent,
  WorkerExecutionReport,
} from "./execution-states";
import type { GeneratedProjectFile } from "./execution-sandbox.server";

export type ExecutionJob = {
  executionId: string;
  applicationId: string;
  projectId: string;
  traceId: string;
  attempt: number;
  status: ExecutionJobStatus;
  workerId: string | null;
  leaseUntil: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  result: WorkerExecutionReport | null;
};

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

function mapJob(row: any): ExecutionJob {
  return {
    executionId: row.execution_id,
    applicationId: row.application_id,
    projectId: row.project_id,
    traceId: row.trace_id,
    attempt: row.attempt,
    status: row.status,
    workerId: row.worker_id ?? null,
    leaseUntil: row.lease_until ?? null,
    createdAt: row.created_at,
    startedAt: row.started_at ?? null,
    finishedAt: row.finished_at ?? null,
    result: (row.result as WorkerExecutionReport | null) ?? null,
  };
}

/** Cria/enfileira a execução. Idempotente por (executionId). */
export async function enqueueExecution(input: {
  executionId: string;
  contract: ApplicationContract;
  files: GeneratedProjectFile[];
  attempt: number;
  userId?: string | null;
}): Promise<ExecutionJob | null> {
  try {
    const db = await admin();
    const { data, error } = await db
      .from("application_execution_jobs" as any)
      .upsert(
        {
          execution_id: input.executionId,
          application_id: input.contract.metadata.applicationId,
          project_id: input.contract.metadata.projectId,
          user_id: input.userId ?? null,
          trace_id: input.contract.metadata.traceId,
          attempt: input.attempt,
          status: "QUEUED",
          contract: input.contract as any,
          files: input.files as any,
          result: null,
          worker_id: null,
          lease_until: null,
          finished_at: null,
        } as any,
        { onConflict: "execution_id" },
      )
      .select("*")
      .single();
    if (error || !data) return null;
    return mapJob(data);
  } catch {
    return null;
  }
}

export async function getExecutionJob(executionId: string): Promise<ExecutionJob | null> {
  try {
    const db = await admin();
    const { data } = await db
      .from("application_execution_jobs" as any)
      .select("*")
      .eq("execution_id", executionId)
      .maybeSingle();
    return data ? mapJob(data) : null;
  } catch {
    return null;
  }
}

const TERMINAL: ExecutionJobStatus[] = ["SUCCEEDED", "FAILED", "UNSUPPORTED", "CANCELLED", "EXPIRED"];

/** Aguarda o Execution Worker. Retorna null quando o prazo expira (EXECUTION_UNAVAILABLE). */
export async function awaitExecution(
  executionId: string,
  opts: { timeoutMs?: number; pollMs?: number } = {},
): Promise<ExecutionJob | null> {
  const timeout = opts.timeoutMs ?? 0;
  const poll = opts.pollMs ?? 2000;
  const deadline = Date.now() + timeout;
  for (;;) {
    const job = await getExecutionJob(executionId);
    if (job && TERMINAL.includes(job.status)) return job;
    if (Date.now() >= deadline) return null;
    await new Promise((r) => setTimeout(r, Math.min(poll, Math.max(0, deadline - Date.now()))));
  }
}

export async function cancelExecution(executionId: string, reason: string): Promise<void> {
  try {
    const db = await admin();
    await db.rpc("nexora_finish_execution_job" as any, {
      _execution_id: executionId,
      _worker_id: null,
      _status: "CANCELLED",
      _result: { reason } as any,
    } as any);
  } catch {
    /* best-effort */
  }
}

export async function emitExecutionEvent(input: {
  executionId: string;
  traceId: string;
  stage: string;
  event: ExecutionLogEvent | string;
  level?: "info" | "warn" | "error";
  message?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const db = await admin();
    await db.from("application_execution_events" as any).insert({
      execution_id: input.executionId,
      trace_id: input.traceId,
      stage: input.stage,
      event: input.event,
      level: input.level ?? "info",
      message: input.message ?? null,
      metadata: (input.metadata ?? {}) as any,
    } as any);
  } catch {
    /* observabilidade best-effort */
  }
}

/** Indica se existe plano de execução configurado (worker externo habilitado). */
export function executionPlaneEnabled(): boolean {
  return Boolean(process.env["NEXORA_EXECUTION_WORKER_TOKEN"]);
}
