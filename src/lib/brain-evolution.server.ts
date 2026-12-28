/**
 * NEXORA — BRAIN EVOLUTION MANAGER (FASE 4.8)
 *
 * Cria candidatos evolutivos com base em evidência (learning + performance +
 * intelligence + prompt improvements). Nunca aplica em produção — todo
 * candidato precisa passar por simulação + regression guard.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { analyzeLearningPatterns } from "./continuous-learning.server";

export type EvolutionStatus = "pending" | "testing" | "approved" | "rejected" | "rollback";

export interface BrainEvolutionCandidate {
  id: string;
  brain: string;
  flow: string;
  currentVersion: number | null;
  proposedVersion: number | null;
  reason: string;
  expectedImprovement: number;
  confidenceScore: number;
  status: EvolutionStatus;
  createdAt: string;
}

interface PerfRow {
  brain_name: string;
  flow: string;
  approval_rate: number;
  average_final_score: number;
  common_failures: unknown;
  evolution_score: number;
}

/** Busca versão ativa atual (ou null). */
export async function getActiveBrainVersion(brain: string, flow: string): Promise<number | null> {
  const { data, error } = await supabaseAdmin
    .from("nexora_brain_versions" as never)
    .select("version")
    .eq("brain_name", brain)
    .eq("flow", flow)
    .eq("status", "active")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  const row = data as unknown as { version: number } | null;
  return row?.version ?? null;
}

/** Cria uma nova versão imutável para o brain (nunca sobrescreve). */
export async function createBrainVersion(input: {
  brain: string;
  flow: string;
  configuration: Record<string, unknown>;
  promptRules: unknown[];
  qualityProfile?: string;
  status?: "active" | "testing" | "archived";
}): Promise<number | null> {
  const { data: last } = await supabaseAdmin
    .from("nexora_brain_versions" as never)
    .select("version")
    .eq("brain_name", input.brain)
    .eq("flow", input.flow)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const next = ((last as unknown as { version: number } | null)?.version ?? 0) + 1;
  const { error } = await supabaseAdmin
    .from("nexora_brain_versions" as never)
    .insert({
      brain_name: input.brain,
      flow: input.flow,
      version: next,
      configuration: input.configuration as unknown,
      prompt_rules: input.promptRules as unknown,
      quality_profile: input.qualityProfile ?? null,
      status: input.status ?? "testing",
    } as never);
  if (error) {
    console.warn("[brain-evolution] createVersion failed", error.message);
    return null;
  }
  return next;
}

/** Identifica oportunidades e persiste candidatos pending. */
export async function generateEvolutionCandidates(): Promise<{ inserted: number }> {
  const { data: perfData } = await supabaseAdmin
    .from("nexora_brain_performance" as never)
    .select("brain_name, flow, approval_rate, average_final_score, common_failures, evolution_score")
    .limit(200);
  const rows = ((perfData ?? []) as unknown) as PerfRow[];
  const patterns = await analyzeLearningPatterns();

  const failByBrain = new Map<string, Array<{ issue: string; count: number }>>();
  for (const f of patterns.failurePatterns) {
    const k = `${f.brain}::${f.flow}`;
    const arr = failByBrain.get(k) ?? [];
    arr.push({ issue: f.issue, count: f.count });
    failByBrain.set(k, arr);
  }

  let inserted = 0;
  for (const r of rows) {
    const needsEvolution =
      Number(r.approval_rate) < 0.75 ||
      Number(r.average_final_score) < 75 ||
      Number(r.evolution_score) < 70;
    if (!needsEvolution) continue;

    const k = `${r.brain_name}::${r.flow}`;
    const fails = failByBrain.get(k) ?? [];
    if (fails.length === 0) continue;

    const topIssues = fails.slice(0, 5);
    const reason = `Performance abaixo do alvo (approval ${(r.approval_rate * 100).toFixed(0)}%, score ${r.average_final_score.toFixed(1)}). Issues recorrentes: ${topIssues.map((i) => `${i.issue}(${i.count})`).join(", ")}.`;
    const expected = Math.min(20, topIssues.reduce((a, i) => a + i.count, 0) / 5);
    const confidence = Math.min(0.9, 0.4 + topIssues.reduce((a, i) => a + i.count, 0) / 200);

    // Idempotência: só cria se não existir pending do mesmo brain/flow
    const { data: existing } = await supabaseAdmin
      .from("nexora_brain_evolution_candidates" as never)
      .select("id")
      .eq("brain", r.brain_name)
      .eq("flow", r.flow)
      .eq("status", "pending")
      .limit(1);
    if (existing && (existing as unknown as unknown[]).length > 0) continue;

    const currentVersion = await getActiveBrainVersion(r.brain_name, r.flow);
    const proposedConfig = {
      rules: topIssues.map((i) => ({
        type: "validation",
        target: i.issue,
        description: `Validar/mitigar '${i.issue}' antes de finalizar output`,
      })),
      appliedFrom: "auto-evolution",
    };

    const { error } = await supabaseAdmin
      .from("nexora_brain_evolution_candidates" as never)
      .insert({
        brain: r.brain_name,
        flow: r.flow,
        current_version: currentVersion,
        proposed_version: null,
        reason,
        expected_improvement: expected,
        confidence_score: confidence,
        status: "pending",
        proposed_config: proposedConfig as unknown,
      } as never);
    if (!error) inserted += 1;
  }
  return { inserted };
}

export async function listEvolutionCandidates(status?: EvolutionStatus): Promise<BrainEvolutionCandidate[]> {
  let q = supabaseAdmin
    .from("nexora_brain_evolution_candidates" as never)
    .select("id, brain, flow, current_version, proposed_version, reason, expected_improvement, confidence_score, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) return [];
  return ((data ?? []) as unknown as Array<{
    id: string;
    brain: string;
    flow: string;
    current_version: number | null;
    proposed_version: number | null;
    reason: string;
    expected_improvement: number;
    confidence_score: number;
    status: EvolutionStatus;
    created_at: string;
  }>).map((r) => ({
    id: r.id,
    brain: r.brain,
    flow: r.flow,
    currentVersion: r.current_version,
    proposedVersion: r.proposed_version,
    reason: r.reason,
    expectedImprovement: Number(r.expected_improvement),
    confidenceScore: Number(r.confidence_score),
    status: r.status,
    createdAt: r.created_at,
  }));
}

export async function updateCandidateStatus(
  id: string,
  status: EvolutionStatus,
  simulationResult?: Record<string, unknown>,
  proposedVersion?: number,
): Promise<void> {
  const patch: Record<string, unknown> = { status };
  if (simulationResult) patch.simulation_result = simulationResult;
  if (typeof proposedVersion === "number") patch.proposed_version = proposedVersion;
  const { error } = await supabaseAdmin
    .from("nexora_brain_evolution_candidates" as never)
    .update(patch as never)
    .eq("id", id);
  if (error) console.warn("[brain-evolution] update failed", error.message);
}

export const BrainEvolutionManager = {
  getActiveBrainVersion,
  createBrainVersion,
  generateEvolutionCandidates,
  listEvolutionCandidates,
  updateCandidateStatus,
};
