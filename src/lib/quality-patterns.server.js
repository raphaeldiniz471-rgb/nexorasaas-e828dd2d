/**
 * NEXORA — QUALITY PATTERNS (FASE 4.4.2)
 *
 * Detecta padrões recorrentes a partir de `nexora_quality_intelligence`.
 * Puramente analítico: não altera Quality Gate, Brain, Profiles ou fluxos.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
export async function detectQualityPatterns() {
    const { data, error } = await supabaseAdmin
        .from("nexora_quality_intelligence")
        .select("flow, brain, total_generations, approval_rate, common_issues");
    if (error)
        throw error;
    const rows = (data ?? []);
    const out = [];
    for (const r of rows) {
        const total = Number(r.total_generations ?? 0);
        const approval = Number(r.approval_rate ?? 0);
        const issues = (r.common_issues ?? {});
        for (const [code, agg] of Object.entries(issues)) {
            const freq = Number(agg?.count ?? 0);
            if (!freq)
                continue;
            // impact: frequência normalizada * peso de reprovação
            const failWeight = Math.max(0, 100 - approval) / 100; // 0 (tudo aprova) .. 1 (tudo reprova)
            const freqRatio = total ? Math.min(1, freq / total) : 0;
            const impact = Math.round((freqRatio * 0.6 + failWeight * 0.4) * 100);
            out.push({
                flow: r.flow,
                brain: r.brain,
                issueCode: code,
                source: agg?.source ?? "structural",
                frequency: freq,
                totalGenerations: total,
                approvalRate: approval,
                impact,
                critical: impact >= 60,
            });
        }
    }
    // ordena por impacto desc
    out.sort((a, z) => z.impact - a.impact);
    return out;
}
export const QualityPatterns = { detectQualityPatterns };
