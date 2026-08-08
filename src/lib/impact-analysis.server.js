/**
 * NEXORA — IMPACT ANALYSIS ENGINE.
 *
 * Analisa o impacto de um Structural Diff no ecossistema do projeto.
 */
import { recordStep } from "./performance-intelligence.server";
export async function analyzeProjectImpact(diffs) {
    const step = recordStep("impact_analysis", "Analyzing impact of proposed changes");
    let score = 0;
    const affectedAreas = [];
    const risks = [];
    for (const diff of diffs) {
        if (diff.priority === "CRITICAL")
            score += 40;
        else if (diff.priority === "HIGH")
            score += 20;
        else
            score += 5;
        affectedAreas.push(`${diff.target}:${diff.path}`);
        if (diff.target === "schema")
            risks.push("Data migration conflict potential");
        if (diff.target === "rule")
            risks.push("Business logic regression");
    }
    const level = score > 70 ? "CRITICAL" : score > 40 ? "HIGH" : score > 15 ? "MEDIUM" : "LOW";
    return {
        score: Math.min(score, 100),
        level,
        affectedAreas,
        risks,
        requiresRollbackCheckpoint: level === "HIGH" || level === "CRITICAL"
    };
}
