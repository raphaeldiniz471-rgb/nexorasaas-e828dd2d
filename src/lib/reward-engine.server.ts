/**
 * NEXORA — REWARD ENGINE (FASE 4.7)
 *
 * Calcula reward 0..100 e ajusta confiança das memórias associadas.
 * Puramente analítico. Nunca aprova saída, nunca influencia Quality Gate.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface RewardInput {
  qualityScore: number;      // 0..100
  approved: boolean;
  retryCount: number;
  fallback: boolean;
  regression?: boolean;
  costUsd?: number;
}

function clamp(n: number, lo = 0, hi = 100): number {
  return Math.max(lo, Math.min(hi, n));
}

export function calculateReward(input: RewardInput): number {
  const q = clamp(input.qualityScore);
  const approval = input.approved ? 100 : 0;
  const retryEff = clamp(100 - input.retryCount * 25);
  const cost = input.costUsd ?? 0;
  const costEff = clamp(100 - cost * 500); // $0.20 → 0
  let reward = q * 0.5 + approval * 0.25 + retryEff * 0.15 + costEff * 0.1;
  if (input.fallback) reward -= 10;
  if (input.regression) reward -= 15;
  return clamp(Math.round(reward * 10) / 10);
}

/** Ajusta confiança das memórias do brain/flow segundo reward acumulado. */
export async function updateBrainReward(brainName: string, flow: string): Promise<void> {
  try {
    const { data, error } = await supabaseAdmin
      .from("nexora_learning_events" as never)
      .select("reward_score")
      .eq("brain_name", brainName)
      .eq("flow", flow)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error || !data) return;
    const rows = data as unknown as Array<{ reward_score: number }>;
    if (rows.length < 5) return;
    const avg = rows.reduce((a, r) => a + Number(r.reward_score ?? 0), 0) / rows.length;
    const delta = (avg - 70) / 200; // -0.35..+0.15 typical
    if (Math.abs(delta) < 0.01) return;
    const { data: mem, error: e2 } = await supabaseAdmin
      .from("nexora_brain_memory" as never)
      .select("id, confidence_score")
      .eq("brain_name", brainName)
      .eq("flow", flow)
      .limit(50);
    if (e2 || !mem) return;
    for (const row of mem as unknown as Array<{ id: string; confidence_score: number }>) {
      const next = Math.max(0, Math.min(1, row.confidence_score + delta));
      await supabaseAdmin
        .from("nexora_brain_memory" as never)
        .update({ confidence_score: next } as never)
        .eq("id", row.id);
    }
  } catch (err) {
    console.warn("[reward-engine] updateBrainReward error", err);
  }
}

export const RewardEngine = { calculateReward, updateBrainReward };
