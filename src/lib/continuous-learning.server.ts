/**
 * NEXORA — CONTINUOUS LEARNING ENGINE (FASE 4.7)
 *
 * Registra eventos de aprendizado e detecta padrões. Fire-and-forget.
 * Nunca altera geração, prompts ou Quality Gate.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { calculateReward, updateBrainReward } from "./reward-engine.server";
import { storeBrainMemory } from "./brain-memory.server";

export type LearningEventType = "success" | "failure" | "improvement" | "regression" | "benchmark_result";

export interface RecordLearningInput {
  brainName: string;
  flow: string;
  qualityScore: number;
  semanticScore?: number;
  finalScore?: number;
  approved: boolean;
  retryCount?: number;
  fallback?: boolean;
  regression?: boolean;
  issueCodes?: string[];
  model?: string;
  costUsd?: number;
  metadata?: Record<string, unknown>;
}

export async function recordLearningEvent(input: RecordLearningInput): Promise<void> {
  try {
    const reward = calculateReward({
      qualityScore: input.qualityScore,
      approved: input.approved,
      retryCount: input.retryCount ?? 0,
      fallback: input.fallback ?? false,
      regression: input.regression,
      costUsd: input.costUsd,
    });
    const eventType: LearningEventType = input.regression
      ? "regression"
      : input.approved
        ? (reward >= 85 ? "improvement" : "success")
        : "failure";

    const { error } = await supabaseAdmin
      .from("nexora_learning_events" as never)
      .insert({
        brain_name: input.brainName,
        flow: input.flow,
        event_type: eventType,
        reward_score: reward,
        quality_score: input.qualityScore ?? null,
        semantic_score: input.semanticScore ?? null,
        final_score: input.finalScore ?? null,
        issue_codes: input.issueCodes ?? [],
        model: input.model ?? null,
        cost: input.costUsd ?? null,
        metadata: (input.metadata ?? {}) as unknown,
      } as never);
    if (error) console.warn("[continuous-learning] insert failed", error.message);

    // fire-and-forget: ajusta rewards
    updateBrainReward(input.brainName, input.flow).catch(() => undefined);
  } catch (err) {
    console.warn("[continuous-learning] record error", err);
  }
}

export interface LearningPatterns {
  bestPatterns: Array<{ brain: string; flow: string; avgReward: number; count: number }>;
  failurePatterns: Array<{ brain: string; flow: string; issue: string; count: number }>;
  opportunities: Array<{ brain: string; flow: string; reason: string }>;
  trends: Array<{ brain: string; flow: string; delta: number }>;
}

interface EventRow {
  brain_name: string;
  flow: string;
  event_type: string;
  reward_score: number;
  issue_codes: string[] | null;
  created_at: string;
}

const MAX_EVENTS = 1000;

export async function analyzeLearningPatterns(): Promise<LearningPatterns> {
  const { data, error } = await supabaseAdmin
    .from("nexora_learning_events" as never)
    .select("brain_name, flow, event_type, reward_score, issue_codes, created_at")
    .order("created_at", { ascending: false })
    .limit(MAX_EVENTS);
  if (error) {
    console.warn("[continuous-learning] analyze failed", error.message);
    return { bestPatterns: [], failurePatterns: [], opportunities: [], trends: [] };
  }
  const rows = ((data ?? []) as unknown) as EventRow[];

  const rewardAgg = new Map<string, { sum: number; count: number }>();
  const failAgg = new Map<string, number>();
  const timeAgg = new Map<string, { recent: number[]; older: number[] }>();
  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;

  for (const r of rows) {
    const key = `${r.brain_name}::${r.flow}`;
    const cur = rewardAgg.get(key) ?? { sum: 0, count: 0 };
    cur.sum += Number(r.reward_score ?? 0);
    cur.count += 1;
    rewardAgg.set(key, cur);

    if (r.event_type === "failure" || r.event_type === "regression") {
      const codes = Array.isArray(r.issue_codes) ? r.issue_codes : [];
      for (const c of codes) {
        const k = `${key}::${c}`;
        failAgg.set(k, (failAgg.get(k) ?? 0) + 1);
      }
    }

    const t = timeAgg.get(key) ?? { recent: [], older: [] };
    const isRecent = new Date(r.created_at).getTime() >= cutoff;
    (isRecent ? t.recent : t.older).push(Number(r.reward_score ?? 0));
    timeAgg.set(key, t);
  }

  const bestPatterns = [...rewardAgg.entries()]
    .filter(([, v]) => v.count >= 3)
    .map(([k, v]) => {
      const [brain, flow] = k.split("::");
      return { brain, flow, avgReward: v.sum / v.count, count: v.count };
    })
    .sort((a, b) => b.avgReward - a.avgReward)
    .slice(0, 10);

  const failurePatterns = [...failAgg.entries()]
    .map(([k, count]) => {
      const [brain, flow, issue] = k.split("::");
      return { brain, flow, issue, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const trends = [...timeAgg.entries()]
    .map(([k, v]) => {
      const [brain, flow] = k.split("::");
      const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
      return { brain, flow, delta: avg(v.recent) - avg(v.older) };
    })
    .filter((t) => Math.abs(t.delta) > 2)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 15);

  const opportunities = failurePatterns.slice(0, 10).map((f) => ({
    brain: f.brain,
    flow: f.flow,
    reason: `Issue recorrente '${f.issue}' (${f.count} ocorrências)`,
  }));

  return { bestPatterns, failurePatterns, opportunities, trends };
}

/** Auto-cria memórias failure_pattern para issues com >=10 ocorrências. */
export async function evolveKnowledgeFromEvents(): Promise<{ memoriesCreated: number }> {
  const patterns = await analyzeLearningPatterns();
  let created = 0;
  for (const f of patterns.failurePatterns) {
    if (f.count < 10) continue;
    await storeBrainMemory({
      brainName: f.brain,
      flow: f.flow,
      memoryType: "failure_pattern",
      title: `learning:${f.issue}`,
      description: `Issue '${f.issue}' detectada ${f.count} vezes em ${f.flow}. Priorizar validação/mitigação.`,
      source: "quality_logs",
      confidenceScore: Math.min(0.95, 0.5 + f.count / 100),
      metadata: { issue: f.issue, count: f.count },
    });
    created += 1;
  }
  return { memoriesCreated: created };
}

export const ContinuousLearning = {
  recordLearningEvent,
  analyzeLearningPatterns,
  evolveKnowledgeFromEvents,
};
