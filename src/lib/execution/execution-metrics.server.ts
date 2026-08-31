/**
 * NEXORA EXECUTION WORKER V2 — OBSERVABILIDADE.
 * Métricas derivadas exclusivamente de evidências reais persistidas.
 */
import { EVIDENCE_KEYS, type WorkerExecutionReport } from "./execution-states";

export type ExecutionMetrics = {
  total: number;
  execution_success_rate: number;
  execution_failure_rate: number;
  unsupported_environment_rate: number;
  average_install_time: number;
  average_build_time: number;
  average_test_time: number;
  average_runtime_start_time: number;
  repair_success_rate: number;
  repair_attempts: number;
  runtime_crash_rate: number;
};

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
const rate = (n: number, total: number) => (total ? Number((n / total).toFixed(4)) : 0);

export function computeExecutionMetrics(rows: { status: string; attempt: number; result: WorkerExecutionReport | null }[]): ExecutionMetrics {
  const total = rows.length;
  const succeeded = rows.filter((r) => r.status === "SUCCEEDED").length;
  const failed = rows.filter((r) => r.status === "FAILED").length;
  const unsupported = rows.filter((r) => r.status === "UNSUPPORTED").length;
  const reports = rows.map((r) => r.result).filter(Boolean) as WorkerExecutionReport[];
  const dur = (k: (typeof EVIDENCE_KEYS)[number]) =>
    reports.map((r) => r.evidence?.[k]?.durationMs ?? 0).filter((n) => n > 0);
  const retried = rows.filter((r) => r.attempt > 1);
  return {
    total,
    execution_success_rate: rate(succeeded, total),
    execution_failure_rate: rate(failed, total),
    unsupported_environment_rate: rate(unsupported, total),
    average_install_time: avg(dur("install")),
    average_build_time: avg(dur("build")),
    average_test_time: avg(dur("tests")),
    average_runtime_start_time: avg(dur("runtime")),
    repair_success_rate: rate(retried.filter((r) => r.status === "SUCCEEDED").length, retried.length),
    repair_attempts: retried.length,
    runtime_crash_rate: rate(reports.filter((r) => r.runtime?.status === "CRASHED").length, reports.length),
  };
}

/** Métricas agrupadas por tipo/framework/versão de aplicação. */
export async function loadExecutionMetrics(opts: { sinceHours?: number } = {}): Promise<{
  overall: ExecutionMetrics;
  byApplication: Record<string, ExecutionMetrics>;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - (opts.sinceHours ?? 24 * 7) * 3600_000).toISOString();
  const { data } = await supabaseAdmin
    .from("application_execution_jobs" as any)
    .select("application_id, status, attempt, result")
    .gte("created_at", since)
    .limit(5000);
  const rows = ((data as any[]) ?? []).map((r) => ({ status: r.status, attempt: r.attempt, result: r.result }));
  const byApplication: Record<string, ExecutionMetrics> = {};
  for (const r of (data as any[]) ?? []) {
    const key = r.application_id as string;
    byApplication[key] ??= computeExecutionMetrics(
      ((data as any[]) ?? []).filter((x) => x.application_id === key).map((x) => ({ status: x.status, attempt: x.attempt, result: x.result })),
    );
  }
  return { overall: computeExecutionMetrics(rows), byApplication };
}
