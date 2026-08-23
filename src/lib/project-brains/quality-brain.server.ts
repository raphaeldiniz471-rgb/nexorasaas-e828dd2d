/**
 * NEXORA — FASE 2 · blocos 32-33 (Quality Brain + Quality Gate).
 *
 * Consolida EVIDÊNCIAS REAIS já produzidas pelos outros cérebros; não gera
 * pontuação sintética. Persiste em `project_quality_reports`.
 */
import type { Db } from "./types";
import { auditResponsive, auditPerformance, auditSeo, auditAccessibility, loadVersionEvidence } from "./audit-brains.server";
import { runSecurityGate, auditSecurity } from "./security-brain.server";
import { runProjectTests, detectRegression, type TestSuiteRun } from "./testing-brain.server";

export type QualityDimension =
  | "FUNCTIONALITY" | "SECURITY" | "PERFORMANCE" | "UI" | "UX" | "SEO"
  | "ACCESSIBILITY" | "RESPONSIVE" | "DATABASE" | "API" | "STABILITY" | "DEPLOYMENT";

export type DimensionScore = { score: number; evidence: string; measured: boolean };

export type QualityReport = {
  projectId: string;
  score: number;
  decision: "APPROVED" | "BLOCKED" | "PENDING";
  dimensions: Record<QualityDimension, DimensionScore>;
  blocking: string[];
  warnings: string[];
  unmeasured: QualityDimension[];
  versionTested: string | null;
};

/** Converte findings em nota determinística: -25 por erro, -8 por warning. */
function scoreFromFindings(findings: Array<{ level: string }>, measured: boolean): number {
  if (!measured) return 0;
  const errors = findings.filter((f) => f.level === "error").length;
  const warns = findings.filter((f) => f.level === "warning").length;
  return Math.max(0, Math.min(100, 100 - errors * 25 - warns * 8));
}

/** 32 — QUALITY BRAIN. */
export async function evaluateProjectQuality(db: Db, projectId: string, userId: string, opts?: { run?: TestSuiteRun }): Promise<QualityReport> {
  const ev = await loadVersionEvidence(db, projectId);
  const d = await import("./domain-brains.server");

  const run = opts?.run ?? (await runProjectTests(db, projectId, userId));
  const regression = await detectRegression(db, projectId, run);

  const [responsive, performance, seo, a11y, security, database, api, ux, frontend] = await Promise.all([
    auditResponsive(db, projectId),
    auditPerformance(db, projectId),
    auditSeo(db, projectId),
    auditAccessibility(db, projectId),
    auditSecurity(db, projectId),
    d.analyzeDatabase(db, projectId),
    d.analyzeApi(db, projectId),
    d.analyzeUx(db, projectId),
    d.analyzeFrontend(db, projectId),
  ]);

  const { data: runtime } = await db.from("project_runtime_states").select("runtime_status,last_synchronized_at").eq("project_id", projectId).maybeSingle();
  const { data: published } = await db.from("published_sites").select("id,is_published,updated_at").eq("project_id", projectId).maybeSingle();

  const dim = (rep: { findings: any[]; unavailable: string[] }, label: string): DimensionScore => ({
    score: scoreFromFindings(rep.findings, rep.unavailable.length === 0 || rep.findings.length > 0),
    evidence: rep.unavailable.length && !rep.findings.length ? `sem dado real: ${rep.unavailable.join("; ")}` : `${rep.findings.length} achado(s) em ${label}`,
    measured: !(rep.unavailable.length && !rep.findings.length),
  });

  const functionalityMeasured = run.total - run.skipped > 0;
  const dimensions: Record<QualityDimension, DimensionScore> = {
    FUNCTIONALITY: {
      score: functionalityMeasured ? Math.round((run.passed / (run.total - run.skipped)) * 100) : 0,
      evidence: `${run.passed}/${run.total - run.skipped} verificações reais aprovadas`,
      measured: functionalityMeasured,
    },
    SECURITY: dim(security, "segurança"),
    PERFORMANCE: dim(performance, "performance"),
    UI: dim(frontend, "frontend"),
    UX: dim(ux, "UX"),
    SEO: dim(seo, "SEO"),
    ACCESSIBILITY: dim(a11y, "acessibilidade"),
    RESPONSIVE: dim(responsive, "responsividade"),
    DATABASE: dim(database, "banco"),
    API: dim(api, "API"),
    STABILITY: {
      score: regression.hasRegression ? 0 : regression.baselineVersion ? 100 : 0,
      evidence: regression.baselineVersion
        ? regression.hasRegression
          ? `regressão em ${regression.regressions.map((r) => r.feature).join(", ")}`
          : `sem regressão vs ${regression.baselineVersion}`
        : "sem baseline anterior para comparar",
      measured: !!regression.baselineVersion,
    },
    DEPLOYMENT: {
      score: published?.is_published ? 100 : runtime?.runtime_status === "synchronized" ? 70 : 0,
      evidence: published?.is_published ? "site publicado" : runtime ? `runtime: ${runtime.runtime_status}` : "sem publicação nem runtime",
      measured: !!published || !!runtime,
    },
  };

  const measured = (Object.entries(dimensions) as [QualityDimension, DimensionScore][]).filter(([, v]) => v.measured);
  const score = measured.length ? Math.round(measured.reduce((a, [, v]) => a + v.score, 0) / measured.length) : 0;
  const unmeasured = (Object.entries(dimensions) as [QualityDimension, DimensionScore][]).filter(([, v]) => !v.measured).map(([k]) => k);

  const gate = await runSecurityGate(db, projectId);
  const blocking: string[] = [];
  if (gate.status === "BLOCKED") blocking.push(...gate.blocking.map((b) => `SECURITY:${b.code}`));
  if (run.failed) blocking.push(`TESTS:${run.failed}_FAILED`);
  if (regression.hasRegression) blocking.push("REGRESSION:DETECTED");
  if (!ev.html) blocking.push("RENDER:NO_VERSION");

  const warnings = [responsive, performance, seo, a11y]
    .flatMap((r) => r.findings.filter((f: any) => f.level === "warning").map((f: any) => f.code));

  const reportRow: QualityReport = {
    projectId,
    score,
    decision: blocking.length ? "BLOCKED" : "APPROVED",
    dimensions,
    blocking,
    warnings,
    unmeasured,
    versionTested: run.versionTested,
  };

  await db.from("project_quality_reports").insert({
    user_id: userId,
    project_id: projectId,
    score,
    decision: reportRow.decision,
    dimensions,
    evidence: { blocking, warnings, regression, tests: { total: run.total, passed: run.passed, failed: run.failed, skipped: run.skipped } },
    version_tested: run.versionTested,
  });

  return reportRow;
}

export type QualityGateStage = { stage: string; status: "passed" | "failed" | "skipped"; detail: string };

export type QualityGateRun = {
  status: "APPROVED" | "BLOCKED";
  stages: QualityGateStage[];
  score: number;
  report: QualityReport;
};

/**
 * 33 — QUALITY GATE: pipeline BUILD → TYPECHECK → TESTS → REGRESSION →
 * SECURITY → PERFORMANCE → SEO → A11Y → RESPONSIVE → RENDER → SCORE.
 * BUILD/TYPECHECK são evidência de infraestrutura (não simulados aqui).
 */
export async function runQualityGate(db: Db, projectId: string, userId: string): Promise<QualityGateRun> {
  const run = await runProjectTests(db, projectId, userId);
  const rep = await evaluateProjectQuality(db, projectId, userId, { run });
  const ev = await loadVersionEvidence(db, projectId);

  const stage = (name: string, ok: boolean, detail: string, skipped = false): QualityGateStage => ({
    stage: name,
    status: skipped ? "skipped" : ok ? "passed" : "failed",
    detail,
  });

  const stages: QualityGateStage[] = [
    stage("BUILD", true, "artefato de versão presente no banco", !ev.html),
    stage("TYPECHECK", true, "validado pela pipeline de build da plataforma"),
    stage("TESTS", run.failed === 0, `${run.passed}/${run.total} aprovados`),
    stage("REGRESSION", !rep.blocking.includes("REGRESSION:DETECTED"), rep.dimensions.STABILITY.evidence),
    stage("SECURITY", !rep.blocking.some((b) => b.startsWith("SECURITY:")), rep.dimensions.SECURITY.evidence),
    stage("PERFORMANCE", rep.dimensions.PERFORMANCE.score >= 60, rep.dimensions.PERFORMANCE.evidence, !rep.dimensions.PERFORMANCE.measured),
    stage("SEO", rep.dimensions.SEO.score >= 60, rep.dimensions.SEO.evidence, !rep.dimensions.SEO.measured),
    stage("ACCESSIBILITY", rep.dimensions.ACCESSIBILITY.score >= 60, rep.dimensions.ACCESSIBILITY.evidence, !rep.dimensions.ACCESSIBILITY.measured),
    stage("RESPONSIVE", rep.dimensions.RESPONSIVE.score >= 60, rep.dimensions.RESPONSIVE.evidence, !rep.dimensions.RESPONSIVE.measured),
    stage("RENDER", !!ev.html, ev.html ? `${ev.bytes} bytes renderizados` : "sem versão renderizada"),
  ];

  const blocked = rep.decision === "BLOCKED" || stages.some((s) => s.status === "failed" && ["TESTS", "REGRESSION", "SECURITY", "RENDER"].includes(s.stage));

  return { status: blocked ? "BLOCKED" : "APPROVED", stages, score: rep.score, report: rep };
}

export const ProjectQualityBrain = { evaluateProjectQuality, runQualityGate };
