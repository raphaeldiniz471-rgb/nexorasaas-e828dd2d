/**
 * NEXORA — ADAPTIVE PROMPT ENGINE (FASE 4.7)
 *
 * Gera SUGESTÕES textuais de melhoria de prompts baseadas em patterns/perf.
 * Nunca aplica em produção. Toda sugestão vai para nexora_prompt_improvements
 * com status='pending' e precisa passar por benchmark + regression guard.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { analyzeLearningPatterns } from "./continuous-learning.server";

export interface ImprovementSuggestion {
  brain: string;
  flow: string;
  suggestion: string;
  evidence: Record<string, unknown>;
  expectedGain: number;
}

export async function generateImprovementSuggestions(): Promise<ImprovementSuggestion[]> {
  const patterns = await analyzeLearningPatterns();
  const grouped = new Map<string, { issues: Array<{ issue: string; count: number }>; count: number }>();
  for (const f of patterns.failurePatterns) {
    const k = `${f.brain}::${f.flow}`;
    const cur = grouped.get(k) ?? { issues: [], count: 0 };
    cur.issues.push({ issue: f.issue, count: f.count });
    cur.count += f.count;
    grouped.set(k, cur);
  }
  const suggestions: ImprovementSuggestion[] = [];
  for (const [k, v] of grouped.entries()) {
    if (v.count < 5) continue;
    const [brain, flow] = k.split("::");
    const top = v.issues.slice(0, 5).map((i) => `- ${i.issue} (${i.count}x)`).join("\n");
    suggestions.push({
      brain,
      flow,
      suggestion: `Antes de gerar a saída para o fluxo "${flow}", validar explicitamente os seguintes pontos recorrentes de falha:\n${top}\n\nIncluir checklist de arquitetura, entidades, regras de negócio, permissões e fluxos antes de qualquer decisão de UI.`,
      evidence: { failuresTotal: v.count, topIssues: v.issues.slice(0, 5) },
      expectedGain: Math.min(20, v.count / 5),
    });
  }
  return suggestions.sort((a, b) => b.expectedGain - a.expectedGain).slice(0, 20);
}

/** Persiste sugestões como pending (idempotente por brain+flow+prefix). */
export async function persistImprovementSuggestions(): Promise<{ inserted: number }> {
  const suggestions = await generateImprovementSuggestions();
  let inserted = 0;
  for (const s of suggestions) {
    const { data: existing } = await supabaseAdmin
      .from("nexora_prompt_improvements" as never)
      .select("id")
      .eq("brain", s.brain)
      .eq("flow", s.flow)
      .eq("status", "pending")
      .limit(1);
    if (existing && (existing as unknown as unknown[]).length > 0) continue;
    const { error } = await supabaseAdmin
      .from("nexora_prompt_improvements" as never)
      .insert({
        brain: s.brain,
        flow: s.flow,
        current_version: null,
        suggestion: s.suggestion,
        evidence: s.evidence as unknown,
        expected_gain: s.expectedGain,
        status: "pending",
      } as never);
    if (!error) inserted += 1;
  }
  return { inserted };
}

export const AdaptivePromptEngine = {
  generateImprovementSuggestions,
  persistImprovementSuggestions,
};
