/**
 * NEXORA — COST INTELLIGENCE (FASE 4.5)
 *
 * Rastreia custo estimado por chamada de IA em nexora_ai_cost_tracking.
 * Fire-and-forget. Não bloqueia geração. Estimativa em USD (referencial).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Preços referenciais por 1M tokens (USD). Somente para estimativa interna. */
const PRICE_TABLE: Record<string, { in: number; out: number }> = {
  "google/gemini-3.1-flash-lite": { in: 0.05, out: 0.2 },
  "google/gemini-3-flash-preview": { in: 0.15, out: 0.6 },
  "google/gemini-3.5-flash": { in: 0.3, out: 1.2 },
  "google/gemini-3.1-pro-preview": { in: 1.25, out: 5.0 },
  "google/gemini-2.5-pro": { in: 1.25, out: 5.0 },
  "google/gemini-2.5-flash": { in: 0.15, out: 0.6 },
  "google/gemini-2.5-flash-lite": { in: 0.05, out: 0.2 },
  "openai/gpt-5": { in: 5, out: 20 },
  "openai/gpt-5-mini": { in: 0.5, out: 2 },
  "openai/gpt-5-nano": { in: 0.1, out: 0.4 },
  "openai/gpt-5.4": { in: 3, out: 12 },
  "openai/gpt-5.4-mini": { in: 0.5, out: 2 },
  "openai/gpt-5.4-nano": { in: 0.1, out: 0.4 },
  "openai/gpt-5.5": { in: 6, out: 24 },
};

export function estimateCost(model: string, tokensInput: number, tokensOutput: number): number {
  const p = PRICE_TABLE[model];
  if (!p) return 0;
  return (tokensInput / 1_000_000) * p.in + (tokensOutput / 1_000_000) * p.out;
}

export interface CostTrackInput {
  flow: string;
  brain?: string | null;
  model: string;
  tokensInput?: number;
  tokensOutput?: number;
  qualityScore?: number | null;
  meta?: Record<string, unknown>;
}

/** Fire-and-forget. Nunca lança. */
export function trackAICost(input: CostTrackInput): void {
  const tokensInput = Math.max(0, Number(input.tokensInput ?? 0));
  const tokensOutput = Math.max(0, Number(input.tokensOutput ?? 0));
  const estimated = estimateCost(input.model, tokensInput, tokensOutput);
  supabaseAdmin
    .from("nexora_ai_cost_tracking" as never)
    .insert({
      flow: input.flow,
      brain: input.brain ?? null,
      model: input.model,
      tokens_input: tokensInput,
      tokens_output: tokensOutput,
      estimated_cost: estimated,
      quality_score: input.qualityScore ?? null,
      meta: (input.meta ?? {}) as unknown,
    } as never)
    .then(({ error }) => {
      if (error) console.warn("[cost-intelligence] track failed", error.message);
    });
}

export interface CostSummary {
  model: string;
  calls: number;
  tokensIn: number;
  tokensOut: number;
  cost: number;
  avgQuality: number;
}

export async function getCostSummary(opts?: { flow?: string; sinceDays?: number; limit?: number }): Promise<CostSummary[]> {
  const since = new Date(Date.now() - (opts?.sinceDays ?? 30) * 86400_000).toISOString();
  let q = supabaseAdmin
    .from("nexora_ai_cost_tracking" as never)
    .select("model, tokens_input, tokens_output, estimated_cost, quality_score")
    .gte("created_at", since)
    .limit(opts?.limit ?? 10000);
  if (opts?.flow) q = q.eq("flow", opts.flow);
  const { data, error } = await q;
  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<{
    model: string;
    tokens_input: number | null;
    tokens_output: number | null;
    estimated_cost: number | null;
    quality_score: number | null;
  }>;

  const map = new Map<string, CostSummary>();
  for (const r of rows) {
    const s = map.get(r.model) ?? { model: r.model, calls: 0, tokensIn: 0, tokensOut: 0, cost: 0, avgQuality: 0 };
    s.calls++;
    s.tokensIn += Number(r.tokens_input ?? 0);
    s.tokensOut += Number(r.tokens_output ?? 0);
    s.cost += Number(r.estimated_cost ?? 0);
    if (r.quality_score !== null && r.quality_score !== undefined) {
      s.avgQuality += Number(r.quality_score);
    }
    map.set(r.model, s);
  }
  return Array.from(map.values())
    .map((s) => ({ ...s, avgQuality: s.calls ? Math.round(s.avgQuality / s.calls) : 0, cost: Number(s.cost.toFixed(4)) }))
    .sort((a, z) => z.cost - a.cost);
}

export const CostIntelligence = { estimateCost, trackAICost, getCostSummary };
