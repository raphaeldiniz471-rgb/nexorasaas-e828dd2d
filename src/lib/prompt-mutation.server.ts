/**
 * NEXORA — PROMPT MUTATION (FASE 4.4.3)
 *
 * Recebe recomendações do Quality Evolution e gera SUGESTÕES textuais de
 * mutação de prompt. Não aplica nada em produção — persiste sugestões
 * auditáveis em nexora_quality_recommendations (kind = 'mutation_suggestion').
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { listPendingRecommendations } from "./prompt-intelligence.server";
import { getActivePromptVersion } from "./prompt-registry.server";

export interface MutationSuggestion {
  flow: string;
  brain: string;
  issueCode: string;
  baseVersion: number | null;
  suggestion: string;
  rationale: string;
  impact: number;
  frequency: number;
}

function buildSuggestion(rec: {
  flow: string;
  brain: string;
  issue_code: string;
  recommendation: string;
  impact: number;
  frequency: number;
  source: string;
}): { suggestion: string; rationale: string } {
  const header =
    rec.source === "semantic"
      ? "Adicionar diretriz semântica ao prompt:"
      : "Adicionar regra estrutural ao prompt:";
  const suggestion = `${header}\n\n> ${rec.recommendation}\n\nInserir essa cláusula na seção "REGRAS" do prompt de ${rec.flow}/${rec.brain}, priorizando antes das instruções de formato.`;
  const rationale = `Padrão "${rec.issue_code}" detectado ${rec.frequency}x com impacto ${rec.impact}/100.`;
  return { suggestion, rationale };
}

/** Gera sugestões a partir das recomendações pendentes. Não aplica nada. */
export async function generateMutationSuggestions(opts?: {
  minImpact?: number;
  limit?: number;
}): Promise<{ inserted: number; suggestions: MutationSuggestion[] }> {
  const minImpact = opts?.minImpact ?? 40;
  const limit = opts?.limit ?? 20;

  const recs = await listPendingRecommendations(200);
  const filtered = recs.filter((r) => Number((r as { impact?: number }).impact ?? 0) >= minImpact).slice(0, limit);
  if (!filtered.length) return { inserted: 0, suggestions: [] };

  const suggestions: MutationSuggestion[] = [];
  for (const r of filtered) {
    const row = r as unknown as {
      flow: string;
      brain: string;
      issue_code: string;
      recommendation: string;
      impact: number;
      frequency: number;
      source: string;
    };
    const active = await getActivePromptVersion(row.flow, row.brain).catch(() => null);
    const { suggestion, rationale } = buildSuggestion(row);
    suggestions.push({
      flow: row.flow,
      brain: row.brain,
      issueCode: row.issue_code,
      baseVersion: active?.version ?? null,
      suggestion,
      rationale,
      impact: row.impact,
      frequency: row.frequency,
    });
  }

  // Persistimos como recomendações com meta.kind='mutation_suggestion' (upsert idempotente).
  const payload = suggestions.map((s) => ({
    flow: s.flow,
    brain: s.brain,
    issue_code: `mut:${s.issueCode}`,
    source: "structural",
    frequency: s.frequency,
    impact: s.impact,
    recommendation: s.suggestion,
    status: "pending",
    meta: {
      kind: "mutation_suggestion",
      base_version: s.baseVersion,
      rationale: s.rationale,
    } as unknown,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabaseAdmin
    .from("nexora_quality_recommendations" as never)
    .upsert(payload as never, { onConflict: "flow,brain,issue_code" });
  if (error) throw error;

  return { inserted: payload.length, suggestions };
}

/** Lista mutações sugeridas pendentes. */
export async function listPendingMutations(limit = 30): Promise<Array<Record<string, unknown>>> {
  const { data, error } = await supabaseAdmin
    .from("nexora_quality_recommendations" as never)
    .select("*")
    .eq("status", "pending")
    .like("issue_code", "mut:%")
    .order("impact", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Array<Record<string, unknown>>;
}

/** Fire-and-forget seguro. Nunca lança. */
export function scheduleMutationGeneration(): void {
  const g = globalThis as unknown as { __nxMutLastRun?: number };
  const now = Date.now();
  if (g.__nxMutLastRun && now - g.__nxMutLastRun < 600_000) return;
  g.__nxMutLastRun = now;
  generateMutationSuggestions().catch((e) => {
    console.warn("[prompt-mutation] failed", (e as Error)?.message);
  });
}

export const PromptMutation = {
  generateMutationSuggestions,
  listPendingMutations,
  scheduleMutationGeneration,
};
