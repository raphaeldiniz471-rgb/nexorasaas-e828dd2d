/**
 * NEXORA V34 — VISUAL REFINEMENT AUDITOR.
 * 
 * Auditor especializado para o Quality Gate do V34.
 */
import { VisualIssue, VisualScore } from "./page-refinement-engine.server";

export type RefinementAuditResult = {
  status: "APPROVED" | "BLOCK_DELIVERY" | "REVIEW_REQUIRED";
  score: VisualScore;
  findings: VisualIssue[];
  checkedAt: string;
};

export function auditVisualRefinement(report: any): RefinementAuditResult {
  const findings: VisualIssue[] = report.cycles.flatMap((c: any) => c.issues);
  const critical = findings.filter(f => f.severity === "CRITICAL");
  
  const score = report.finalScore || 0;
  
  let status: RefinementAuditResult["status"] = "APPROVED";
  if (critical.length > 0 || score < 60) {
    status = "BLOCK_DELIVERY";
  } else if (score < 85) {
    status = "REVIEW_REQUIRED";
  }

  return {
    status,
    score: report.score || { overall: score },
    findings,
    checkedAt: new Date().toISOString()
  };
}
