/**
 * NEXORA — QUALITY EVOLUTION ENGINE (FASE 4.4.2)
 *
 * Orquestra: Logs → Intelligence → Patterns → Recommendations → Dashboard.
 * Puramente analítico e fire-and-forget. NÃO altera geração/IA.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { updateQualityIntelligence, getQualityDashboard } from "./quality-intelligence.server";
import { detectQualityPatterns } from "./quality-patterns.server";
import { generatePromptRecommendations, listPendingRecommendations } from "./prompt-intelligence.server";
import { storeBrainMemory } from "./brain-memory.server";
import { updateBrainPerformance } from "./brain-performance.server";
import { evolveKnowledgeFromEvents } from "./continuous-learning.server";
import { persistImprovementSuggestions } from "./adaptive-prompt-engine.server";
import { generateEvolutionCandidates } from "./brain-evolution.server";
export async function runQualityEvolution(opts) {
    const started = Date.now();
    const intel = await updateQualityIntelligence({ sinceDays: opts?.sinceDays });
    const patterns = await detectQualityPatterns();
    const critical = patterns.filter((p) => p.critical).length;
    const rec = await generatePromptRecommendations({
        minImpact: opts?.minImpact,
        minFrequency: opts?.minFrequency,
    });
    // Fire-and-forget: cria memórias de failure_pattern para padrões críticos
    const brainSet = new Set();
    for (const p of patterns) {
        if (!p.critical || !p.brain || !p.flow)
            continue;
        brainSet.add(`${p.brain}::${p.flow}`);
        storeBrainMemory({
            brainName: p.brain,
            flow: p.flow,
            memoryType: "failure_pattern",
            title: `issue:${p.issueCode}`,
            description: `Padrão recorrente (${p.source}) impacto ${p.impact.toFixed(1)} — frequência ${p.frequency} em ${p.totalGenerations} gerações. Aprovação ${(p.approvalRate * 100).toFixed(0)}%.`,
            source: "quality_evolution",
            confidenceScore: Math.min(0.9, 0.5 + p.impact / 200),
            metadata: { issueCode: p.issueCode, impact: p.impact, frequency: p.frequency },
        }).catch(() => undefined);
    }
    // Atualiza performance por brain/flow encontrados
    for (const key of brainSet) {
        const [brain, flow] = key.split("::");
        updateBrainPerformance(brain, flow).catch(() => undefined);
    }
    // Fire-and-forget: continuous learning evolution
    evolveKnowledgeFromEvents().catch(() => undefined);
    persistImprovementSuggestions().catch(() => undefined);
    generateEvolutionCandidates().catch(() => undefined);
    return {
        intelligenceUpdated: intel.updated,
        patternsDetected: patterns.length,
        criticalPatterns: critical,
        recommendationsInserted: rec.inserted,
        durationMs: Date.now() - started,
    };
}
/** Fire-and-forget com debounce de 5 min. Nunca lança. */
export function scheduleQualityEvolution() {
    const g = globalThis;
    const now = Date.now();
    if (g.__nxEvoLastRun && now - g.__nxEvoLastRun < 300000)
        return;
    g.__nxEvoLastRun = now;
    runQualityEvolution().catch((e) => {
        console.warn("[quality-evolution] run failed", e?.message);
    });
}
export async function getEvolutionDashboard() {
    const [dash, patterns, recs, intel] = await Promise.all([
        getQualityDashboard(),
        detectQualityPatterns(),
        listPendingRecommendations(30),
        supabaseAdmin
            .from("nexora_quality_intelligence")
            .select("flow, brain, approval_rate, total_generations"),
    ]);
    const rows = (intel.data ?? []);
    const brains = rows
        .filter((r) => Number(r.total_generations ?? 0) > 0)
        .map((r) => ({ flow: r.flow, brain: r.brain, approvalRate: Number(r.approval_rate ?? 0) }));
    const sorted = [...brains].sort((a, z) => z.approvalRate - a.approvalRate);
    // retryRate agregado a partir da média ponderada por total_generations não está no dashboard atual;
    // aproxima via patterns (ratio de patterns.critical / total flows).
    const flowsWithRetry = patterns.length ? patterns.filter((p) => p.critical).length / patterns.length : 0;
    return {
        overallScore: dash.overallScore,
        approvalRate: dash.approvalRate,
        retryRate: Math.round(flowsWithRetry * 100),
        topIssues: dash.topIssues,
        bestBrains: sorted.slice(0, 5),
        worstBrains: sorted.slice(-5).reverse(),
        criticalPatterns: patterns.filter((p) => p.critical).slice(0, 20),
        pendingRecommendations: recs,
    };
}
export const QualityEvolution = {
    runQualityEvolution,
    scheduleQualityEvolution,
    getEvolutionDashboard,
};
