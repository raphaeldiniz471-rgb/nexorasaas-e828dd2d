export function auditVisualRefinement(report) {
    const findings = report.cycles.flatMap((c) => c.issues);
    const critical = findings.filter(f => f.severity === "CRITICAL");
    const score = report.finalScore || 0;
    let status = "APPROVED";
    if (critical.length > 0 || score < 60) {
        status = "BLOCK_DELIVERY";
    }
    else if (score < 85) {
        status = "REVIEW_REQUIRED";
    }
    return {
        status,
        score: report.score || { overall: score },
        findings,
        checkedAt: new Date().toISOString()
    };
}
