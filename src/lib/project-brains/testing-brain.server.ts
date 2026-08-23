/**
 * NEXORA — FASE 2 · blocos 26-27 (Testing Brain + Regression Brain).
 *
 * Não cria testes artificiais: cada teste executa uma verificação real já
 * existente no sistema (brains de domínio da Fase 1, auditorias da Fase 2,
 * segurança e persistência) e registra o resultado em `project_test_runs`.
 */
import type { Db, BrainReport } from "./types";
import { report } from "./types";
import { auditResponsive, auditPerformance, auditSeo, auditAccessibility, loadVersionEvidence } from "./audit-brains.server";
import { auditSecurity } from "./security-brain.server";

export type TestKind = "unit" | "integration" | "api" | "e2e" | "ui" | "security" | "persistence" | "render";
export type TestStatus = "passed" | "failed" | "skipped";

export type TestResult = {
  feature: string;
  kind: TestKind;
  status: TestStatus;
  result: Record<string, any>;
  durationMs: number;
};

export type TestSuiteRun = {
  projectId: string;
  versionTested: string | null;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  tests: TestResult[];
};

const timed = async (fn: () => Promise<Omit<TestResult, "durationMs">>): Promise<TestResult> => {
  const t0 = Date.now();
  try {
    const r = await fn();
    return { ...r, durationMs: Date.now() - t0 };
  } catch (e) {
    return {
      feature: "unknown",
      kind: "integration",
      status: "failed",
      result: { error: (e as Error).message },
      durationMs: Date.now() - t0,
    };
  }
};

/** 26 — TESTING BRAIN: executa a suíte real do projeto. */
export async function runProjectTests(db: Db, projectId: string, userId: string): Promise<TestSuiteRun> {
  const ev = await loadVersionEvidence(db, projectId);
  const versionTested = ev.versionNumber != null ? `v${ev.versionNumber}` : null;
  const d = await import("./domain-brains.server");

  const tests: TestResult[] = await Promise.all([
    timed(async () => {
      const { data } = await db.from("ai_builder_projects").select("id,name").eq("id", projectId).maybeSingle();
      return { feature: "project.persistence", kind: "persistence" as TestKind, status: data ? "passed" : "failed", result: { found: !!data } };
    }),
    timed(async () => {
      const { data } = await db.from("builder_pages").select("id").eq("project_id", projectId);
      const n = (data ?? []).length;
      return { feature: "pages.persistence", kind: "persistence" as TestKind, status: n > 0 ? "passed" : "skipped", result: { pages: n } };
    }),
    timed(async () => ({
      feature: "render.version",
      kind: "render" as TestKind,
      status: ev.html ? "passed" : ("skipped" as TestStatus),
      result: { bytes: ev.bytes, versionNumber: ev.versionNumber },
    })),
    timed(async () => {
      const r = await auditResponsive(db, projectId);
      return { feature: "ui.responsive", kind: "ui" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await auditAccessibility(db, projectId);
      return { feature: "ui.accessibility", kind: "ui" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await auditSeo(db, projectId);
      return { feature: "seo", kind: "integration" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await auditPerformance(db, projectId);
      return { feature: "performance", kind: "integration" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await auditSecurity(db, projectId);
      return { feature: "security", kind: "security" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await d.analyzeDatabase(db, projectId);
      return { feature: "database", kind: "integration" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await d.analyzeApi(db, projectId);
      return { feature: "api.contract", kind: "api" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await d.analyzeAuth(db, projectId);
      return { feature: "auth", kind: "security" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
    timed(async () => {
      const r = await d.analyzeUx(db, projectId);
      return { feature: "ux.navigation", kind: "e2e" as TestKind, status: r.ok ? "passed" : "failed", result: r as any };
    }),
  ]);

  const run: TestSuiteRun = {
    projectId,
    versionTested,
    total: tests.length,
    passed: tests.filter((t) => t.status === "passed").length,
    failed: tests.filter((t) => t.status === "failed").length,
    skipped: tests.filter((t) => t.status === "skipped").length,
    tests,
  };

  await db.from("project_test_runs").insert(
    tests.map((t) => ({
      user_id: userId,
      project_id: projectId,
      feature: t.feature,
      kind: t.kind,
      status: t.status,
      result: t.result,
      version_tested: versionTested,
      duration_ms: t.durationMs,
    })),
  );

  return run;
}

/** Registry de testes já executados por projeto. */
export async function listTestRuns(db: Db, projectId: string, limit = 100) {
  const { data } = await db
    .from("project_test_runs")
    .select("id,feature,kind,status,version_tested,duration_ms,created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export type RegressionReport = {
  hasRegression: boolean;
  baselineVersion: string | null;
  currentVersion: string | null;
  regressions: Array<{ feature: string; before: string; after: string }>;
  fixed: Array<{ feature: string }>;
};

/** 27 — REGRESSION BRAIN: compara a execução atual com o baseline anterior. */
export async function detectRegression(db: Db, projectId: string, current: TestSuiteRun): Promise<RegressionReport> {
  const { data } = await db
    .from("project_test_runs")
    .select("feature,status,version_tested,created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(400);

  const rows = (data ?? []) as Array<{ feature: string; status: string; version_tested: string | null; created_at: string }>;
  const currentIds = new Set(current.tests.map((t) => t.feature));
  // baseline = execução anterior à atual (primeiro conjunto com timestamp mais antigo por feature)
  const seen = new Set<string>();
  const baseline = new Map<string, string>();
  let baselineVersion: string | null = null;
  let skippedCurrent = 0;
  for (const r of rows) {
    if (skippedCurrent < currentIds.size && currentIds.has(r.feature) && !seen.has(r.feature)) {
      seen.add(r.feature);
      skippedCurrent++;
      continue; // pula o registro recém-inserido da execução atual
    }
    if (!baseline.has(r.feature)) {
      baseline.set(r.feature, r.status);
      baselineVersion = baselineVersion ?? r.version_tested;
    }
  }

  const regressions: RegressionReport["regressions"] = [];
  const fixed: RegressionReport["fixed"] = [];
  for (const t of current.tests) {
    const before = baseline.get(t.feature);
    if (!before) continue;
    if (before === "passed" && t.status === "failed") regressions.push({ feature: t.feature, before, after: t.status });
    if (before === "failed" && t.status === "passed") fixed.push({ feature: t.feature });
  }

  return {
    hasRegression: regressions.length > 0,
    baselineVersion,
    currentVersion: current.versionTested,
    regressions,
    fixed,
  };
}

export async function testingBrainReport(db: Db, projectId: string, userId: string): Promise<BrainReport<Record<string, any>>> {
  const run = await runProjectTests(db, projectId, userId);
  const regression = await detectRegression(db, projectId, run);
  return report(
    "testing",
    { run, regression },
    [
      ...(run.failed ? [{ level: "error" as const, code: "TESTS_FAILED", message: `${run.failed} teste(s) falharam` }] : []),
      ...(regression.hasRegression
        ? [{ level: "error" as const, code: "REGRESSION_DETECTED", message: `regressão em: ${regression.regressions.map((r) => r.feature).join(", ")}` }]
        : []),
    ],
    run.skipped ? [`${run.skipped} verificação(ões) sem dado real disponível`] : [],
  );
}

export const TestingBrain = { runProjectTests, listTestRuns, detectRegression, testingBrainReport };
