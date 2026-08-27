/**
 * Métricas internas do firewall (observabilidade — nunca exibidas ao cliente).
 */
import type { FirewallMetrics, FirewallReport } from "./types";

const metrics: FirewallMetrics = {
  generations: 0,
  fragmentsAnalyzed: 0,
  leaksDetected: 0,
  leaksBlocked: 0,
  regenerations: 0,
  failuresAfterRegeneration: 0,
  falsePositivesReported: 0,
  validationTimeMs: 0,
};

export const getFirewallMetrics = (): FirewallMetrics => ({ ...metrics });

export const reportFalsePositive = (): void => {
  metrics.falsePositivesReported += 1;
};

export const resetFirewallMetrics = (): void => {
  for (const k of Object.keys(metrics) as (keyof FirewallMetrics)[]) metrics[k] = 0;
};

export function recordFirewallRun(report: FirewallReport): void {
  metrics.generations += 1;
  metrics.fragmentsAnalyzed += report.fragmentsAnalyzed;
  metrics.validationTimeMs += report.durationMs;
  for (const f of report.findings) {
    if (f.classification === "leak") metrics.leaksDetected += 1;
    if (f.action === "removed") metrics.leaksBlocked += 1;
    if (f.action === "regenerated") metrics.regenerations += 1;
    if (f.action === "kept" && f.classification === "leak") metrics.failuresAfterRegeneration += 1;
  }
}

/** Log estruturado interno (generation_id, project_id, page_id, component…). */
export function logFirewallReport(report: FirewallReport): void {
  if (!report.findings.length) return;
  console.warn("[prompt-leakage-firewall]", {
    generationId: report.generationId,
    projectId: report.projectId ?? null,
    pageId: report.pageId ?? null,
    blocked: report.blocked,
    fragments: report.fragmentsAnalyzed,
    durationMs: report.durationMs,
    findings: report.findings.map((f) => ({
      componentId: f.path,
      field: f.field,
      classification: f.classification,
      provenance: f.provenance,
      leakageScore: f.leakageScore,
      signals: f.signals,
      action: f.action,
      revalidated: f.action !== "kept",
    })),
  });
}
