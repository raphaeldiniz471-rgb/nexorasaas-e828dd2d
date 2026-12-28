/**
 * NEXORA — QUALITY BENCHMARK RUNNER (FASE 4.4.4)
 *
 * Executa benchmarks registrados em `nexora_quality_benchmarks` de forma isolada.
 * Não afeta produção. Coleta scores via evaluator injetado; persiste actual/passed.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { QualityReport } from "./quality-gate.server";

export interface BenchmarkRow {
  id: string;
  flow: string;
  test_name: string;
  input: Record<string, unknown>;
  expected_quality: number;
  actual_quality: number;
  passed: boolean;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface BenchmarkRunResult {
  total: number;
  passed: number;
  failed: number;
  avgActual: number;
  regressions: Array<{ testName: string; expected: number; actual: number }>;
}

/** Executor recebe o input do benchmark e devolve um QualityReport. */
export type BenchmarkExecutor = (
  input: Record<string, unknown>,
  row: BenchmarkRow,
) => Promise<QualityReport> | QualityReport;

/** Executa todos os benchmarks de um flow (ou todos, se flow omitido). */
export async function runBenchmarks(
  executor: BenchmarkExecutor,
  opts?: { flow?: string; limit?: number },
): Promise<BenchmarkRunResult> {
  const limit = Math.max(1, Math.min(opts?.limit ?? 50, 200));
  let query = supabaseAdmin
    .from("nexora_quality_benchmarks" as never)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (opts?.flow) query = query.eq("flow", opts.flow);
  const { data, error } = await query;
  if (error) throw error;

  const rows = (data ?? []) as unknown as BenchmarkRow[];
  const regressions: BenchmarkRunResult["regressions"] = [];
  let passed = 0;
  let total = 0;
  let sumActual = 0;

  for (const row of rows) {
    total++;
    try {
      const report = await executor(row.input ?? {}, row);
      const actual = Math.round(Number(report.score ?? 0));
      const ok = report.passed === true && actual >= Number(row.expected_quality ?? 0);
      if (ok) passed++;
      else regressions.push({ testName: row.test_name, expected: row.expected_quality, actual });
      sumActual += actual;

      await supabaseAdmin
        .from("nexora_quality_benchmarks" as never)
        .update({
          actual_quality: actual,
          passed: ok,
          meta: { ...(row.meta ?? {}), last_report_issues: report.issues?.slice(0, 5) ?? [] } as unknown,
        } as never)
        .eq("id", row.id);
    } catch (e) {
      regressions.push({
        testName: row.test_name,
        expected: row.expected_quality,
        actual: 0,
      });
      await supabaseAdmin
        .from("nexora_quality_benchmarks" as never)
        .update({
          actual_quality: 0,
          passed: false,
          meta: { ...(row.meta ?? {}), last_error: (e as Error)?.message } as unknown,
        } as never)
        .eq("id", row.id);
    }
  }

  return {
    total,
    passed,
    failed: total - passed,
    avgActual: total ? Math.round(sumActual / total) : 0,
    regressions,
  };
}

export const QualityBenchmarkRunner = { runBenchmarks };
