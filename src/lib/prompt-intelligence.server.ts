/**
 * NEXORA — PROMPT INTELLIGENCE (FASE 4.4.2)
 *
 * Gera recomendações de melhoria de prompts a partir de padrões detectados.
 * Não altera prompts automaticamente. Somente registra sugestões auditáveis
 * em `nexora_quality_recommendations`.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { detectQualityPatterns, type PatternIssue } from "./quality-patterns.server";

export interface PromptRecommendation {
  flow: string;
  brain: string;
  issueCode: string;
  source: "structural" | "semantic";
  frequency: number;
  impact: number;
  recommendation: string;
}

/** Templates de recomendação por código conhecido; fallback genérico. */
const STRUCTURAL_HINTS: Record<string, string> = {
  no_html: "Reforce no prompt que o output deve retornar HTML completo e não-vazio.",
  too_short: "Adicione instrução explícita de tamanho mínimo (ex.: mínimo 4.000 caracteres, com múltiplas seções).",
  no_structure: "Exija seções semânticas HTML (<main>, <section>, <header>, <article>).",
  missing_sections: "Liste explicitamente as seções obrigatórias (hero, features, cta, footer) no prompt.",
  no_cta: "Instrua a incluir pelo menos um CTA real (<a href> ou <button>) visível.",
  placeholder: "Proíba textos genéricos (lorem ipsum, 'coloque aqui', 'seu texto aqui').",
  no_h1: "Exija um único <h1> descritivo no topo.",
  no_big_idea: "Peça uma bigIdea concisa (>= 8 caracteres) antes das variações.",
  no_audience: "Solicite o campo audience obrigatoriamente.",
  no_angle: "Solicite o campo angle obrigatoriamente.",
  no_creatives: "Reforce que o array creatives não pode ficar vazio.",
  count_mismatch: "Especifique quantos criativos por plataforma (platforms × variations).",
  missing_platform: "Liste todas as plataformas obrigatórias no prompt.",
  no_hook: "Exija hook >= 8 caracteres por criativo.",
  weak_caption: "Peça caption >= 20 caracteres com contexto.",
  few_hashtags: "Solicite pelo menos 3 hashtags relevantes.",
  short_script: "Exija roteiro com pelo menos 3 cenas.",
  no_system_type: "Peça systemType obrigatório na spec.",
  no_intention_goal: "Reforce intention.goal como campo obrigatório.",
  few_entities: "Exija ao menos 2 entidades no domínio.",
  entity_no_name: "Toda entidade precisa de name.",
  entity_no_fields: "Toda entidade precisa de fields[] não vazio.",
  field_incomplete: "Todo field precisa de name e type.",
};

function buildRecommendationText(p: PatternIssue): string {
  if (p.source === "semantic") {
    // remove prefixo sem: para exibição
    const raw = p.issueCode.startsWith("sem:") ? p.issueCode.slice(4) : p.issueCode;
    const human = raw.replace(/_/g, " ");
    return `Padrão semântico recorrente ("${human}") no fluxo ${p.flow}/${p.brain} — ajustar diretrizes do Quality Brain para cobrir explicitamente esse ponto no prompt.`;
  }
  const hint = STRUCTURAL_HINTS[p.issueCode];
  if (hint) return hint;
  return `Reduzir ocorrência do código "${p.issueCode}" no fluxo ${p.flow}/${p.brain}: incluir regra específica no prompt tratando esse caso.`;
}

/** Persiste recomendações no banco (upsert por flow+brain+issue_code). */
export async function generatePromptRecommendations(opts?: {
  minImpact?: number;
  minFrequency?: number;
}): Promise<{ inserted: number; recommendations: PromptRecommendation[] }> {
  const minImpact = opts?.minImpact ?? 25;
  const minFrequency = opts?.minFrequency ?? 3;
  const patterns = await detectQualityPatterns();
  const filtered = patterns.filter((p) => p.impact >= minImpact && p.frequency >= minFrequency);
  if (!filtered.length) return { inserted: 0, recommendations: [] };

  const recs: PromptRecommendation[] = filtered.map((p) => ({
    flow: p.flow,
    brain: p.brain,
    issueCode: p.issueCode,
    source: p.source,
    frequency: p.frequency,
    impact: p.impact,
    recommendation: buildRecommendationText(p),
  }));

  const payload = recs.map((r) => ({
    flow: r.flow,
    brain: r.brain,
    issue_code: r.issueCode,
    source: r.source,
    frequency: r.frequency,
    impact: r.impact,
    recommendation: r.recommendation,
    status: "pending",
    meta: {} as unknown,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabaseAdmin
    .from("nexora_quality_recommendations" as never)
    .upsert(payload as never, { onConflict: "flow,brain,issue_code" });
  if (error) throw error;
  return { inserted: payload.length, recommendations: recs };
}

/** Lista recomendações pendentes para o dashboard. */
export async function listPendingRecommendations(limit = 50): Promise<Array<Record<string, unknown>>> {
  const { data, error } = await supabaseAdmin
    .from("nexora_quality_recommendations" as never)
    .select("*")
    .eq("status", "pending")
    .order("impact", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Array<Record<string, unknown>>;
}

export const PromptIntelligence = {
  generatePromptRecommendations,
  listPendingRecommendations,
};
