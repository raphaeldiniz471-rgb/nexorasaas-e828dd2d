/**
 * NEXORA EXECUTION WORKER V2 — ESTADOS E EVIDÊNCIAS.
 *
 * CONTROL PLANE (Cloudflare Worker) nunca executa processos.
 * EXECUTION PLANE (Node Execution Worker) produz as evidências abaixo.
 * UNSUPPORTED_ENVIRONMENT jamais é sucesso.
 */

export type ExecutionJobStatus =
  | "QUEUED"
  | "CLAIMED"
  | "RUNNING"
  | "SUCCEEDED"
  | "FAILED"
  | "UNSUPPORTED"
  | "CANCELLED"
  | "EXPIRED";

export type ApplicationExecutionState =
  | "CREATED"
  | "QUEUED"
  | "EXECUTING"
  | "INSTALLING"
  | "TYPECHECKING"
  | "BUILDING"
  | "TESTING"
  | "STARTING_RUNTIME"
  | "HEALTH_CHECKING"
  | "SMOKE_TESTING"
  | "REPAIRING"
  | "WAITING_EXECUTION"
  | "SUCCEEDED"
  | "FAILED"
  | "UNSUPPORTED_ENVIRONMENT";

export type EvidenceStatus = "PASS" | "FAIL" | "SKIPPED" | "UNSUPPORTED" | "NOT_RUN";

export type EvidenceEntry = {
  status: EvidenceStatus;
  durationMs: number;
  exitCode: number | null;
  command?: string;
  logs: string;
  diagnostics?: {
    file?: string;
    line?: number;
    column?: number;
    code?: string;
    message: string;
    severity?: "error" | "warning";
  }[];
};

export type ExecutionEvidence = {
  install: EvidenceEntry;
  typecheck: EvidenceEntry;
  build: EvidenceEntry;
  tests: EvidenceEntry;
  runtime: EvidenceEntry;
  health: EvidenceEntry;
  smoke: EvidenceEntry;
};

export const EVIDENCE_KEYS = ["install", "typecheck", "build", "tests", "runtime", "health", "smoke"] as const;

export function emptyEvidenceEntry(status: EvidenceStatus = "NOT_RUN"): EvidenceEntry {
  return { status, durationMs: 0, exitCode: null, logs: "", diagnostics: [] };
}

export function emptyEvidence(status: EvidenceStatus = "NOT_RUN"): ExecutionEvidence {
  return {
    install: emptyEvidenceEntry(status),
    typecheck: emptyEvidenceEntry(status),
    build: emptyEvidenceEntry(status),
    tests: emptyEvidenceEntry(status),
    runtime: emptyEvidenceEntry(status),
    health: emptyEvidenceEntry(status),
    smoke: emptyEvidenceEntry(status),
  };
}

/** Resultado devolvido pelo Node Execution Worker ao Control Plane. */
export type WorkerExecutionReport = {
  executionId: string;
  traceId: string;
  workerId: string;
  status: Extract<ExecutionJobStatus, "SUCCEEDED" | "FAILED" | "UNSUPPORTED">;
  evidence: ExecutionEvidence;
  runtime: { url: string | null; port: number | null; pid: number | null; status: string } | null;
  failure: {
    failedStage: string;
    failureType: string;
    exitCode: number | null;
    stdout: string;
    stderr: string;
    stackTrace: string;
    diagnostics: EvidenceEntry["diagnostics"];
  } | null;
  artifacts: { path: string; bytes: number }[];
  startedAt: string;
  finishedAt: string;
};

export const EXECUTION_LOG_EVENTS = [
  "INSTALL_STARTED",
  "INSTALL_COMPLETED",
  "TYPECHECK_STARTED",
  "TYPECHECK_COMPLETED",
  "BUILD_STARTED",
  "BUILD_COMPLETED",
  "TEST_STARTED",
  "TEST_COMPLETED",
  "RUNTIME_STARTED",
  "HEALTH_CHECK",
  "SMOKE_TEST",
  "RUNTIME_STOPPED",
  "EXECUTION_COMPLETED",
] as const;

export type ExecutionLogEvent = (typeof EXECUTION_LOG_EVENTS)[number];
