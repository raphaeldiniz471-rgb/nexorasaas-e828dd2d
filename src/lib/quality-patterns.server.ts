/**
 * NEXORA — QUALITY PATTERNS (FASE 4.4.2)
 *
 * Detecta padrões recorrentes a partir de `nexora_quality_intelligence`.
 * Puramente analítico: não altera Quality Gate, Brain, Profiles ou fluxos.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface PatternIssue {
  flow: string;
  brain: string;
  issueCode: string;
  source: "structural" | "semantic";
  frequency: number;
  totalGenerations: number;
  approvalRate: number;
  impact: number; // 0..100 — quanto o issue afeta o fluxo
  critical: boolean;
}

interface IntelRow {
  flow: string;
  brain: string;
  total_generations: number | null;
  approval_rate: number | null;
  common_issues: unknown;
}

interface IssueEntry { count: number; percentage?: number; source?: "structural" | "semantic" }

export async function detectQualityPatterns(): Promise<PatternIssue[]> {
  const { data, error } = await supabaseAdmin
    .from("nexora_quality_intelligence" as never)
    .select("flow, brain, total_generations, approval_rate, common_issues");
  if (error) throw error;
  const rows = (data ?? []) as unknown as IntelRow[];

  const out: PatternIssue[] = [];
  for (const r of rows) {
    const total = Number(r.total_generations ?? 0);
    const approval = Number(r.approval_rate ?? 0);
    const issues = (r.common_issues ?? {}) as Record<string, IssueEntry>;
    for (const [code, agg] of Object.entries(issues)) {
      const freq = Number(agg?.count ?? 0);
      if (!freq) continue;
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
