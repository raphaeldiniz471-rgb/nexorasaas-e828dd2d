/**
 * NEXORA — AI ORCHESTRATOR (FASE 4.5)
 *
 * Camada de recomendação (não execução). Analisa a tarefa, escolhe pipeline,
 * sugere modelo e Quality Profile. Registra decisão em nexora_ai_decisions.
 *
 * NÃO chama IA, NÃO troca modelo em runtime, NÃO altera Quality Gate.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { analyzeComplexity, type Complexity, type ComplexityInput } from "./complexity-analyzer.server";
import { retrieveBrainMemory, formatMemoriesAsContext, type BrainMemoryRecord } from "./brain-memory.server";

export type QualityProfileName = "fast" | "normal" | "strict" | "critical";
export type Pipeline = "direct" | "structural_only" | "structural_plus_semantic" | "structural_semantic_regression";

export interface OrchestratorRecommendation {
  flow: string;
  complexity: Complexity;
  complexityScore: number;
  pipeline: Pipeline;
  recommendedModel: string;
  recommendedProfile: QualityProfileName;
  reasons: string[];
  memoryContext?: string;
  memories?: BrainMemoryRecord[];
  activeBrainVersion?: number | null;
  approvedEvolutions?: number;
}

/**
 * Mapa referencial de modelos por complexidade. Somente recomendação:
 * o gateway continua respeitando o modelo já configurado no fluxo.
 */
// Nenhum cérebro conhece nomes de modelos. Só a classe de tarefa; o AI Router
// (src/lib/ai/gateway.server.ts) escolhe o provider/modelo em runtime.
const MODEL_BY_COMPLEXITY: Record<Complexity, string> = {
  low: "auto:simple",
  medium: "auto:medium",
  high: "auto:medium",
  critical: "auto:complex",
};

const PROFILE_BY_COMPLEXITY: Record<Complexity, QualityProfileName> = {
  low: "fast",
  medium: "normal",
  high: "strict",
  critical: "critical",
};

const PIPELINE_BY_COMPLEXITY: Record<Complexity, Pipeline> = {
  low: "structural_only",
  medium: "structural_only",
  high: "structural_plus_semantic",
  critical: "structural_semantic_regression",
};

export interface OrchestrateInput extends ComplexityInput {
  dryRun?: boolean;
  brainName?: string;
  niche?: string;
  includeMemory?: boolean;
  evolutionAware?: boolean;
}

/** Gera recomendação e persiste decisão (fire-and-forget de log). */
export async function orchestrateTask(input: OrchestrateInput): Promise<OrchestratorRecommendation> {
  const report = analyzeComplexity(input);

  const rec: OrchestratorRecommendation = {
    flow: input.flow,
    complexity: report.complexity,
    complexityScore: report.score,
    pipeline: PIPELINE_BY_COMPLEXITY[report.complexity],
    recommendedModel: MODEL_BY_COMPLEXITY[report.complexity],
    recommendedProfile: PROFILE_BY_COMPLEXITY[report.complexity],
    reasons: report.reasons,
  };

  if (input.includeMemory && input.brainName) {
    try {
      const memories = await retrieveBrainMemory({
        brainName: input.brainName,
        flow: input.flow,
        niche: input.niche,
        limit: 10,
      });
      rec.memories = memories;
      rec.memoryContext = formatMemoriesAsContext(memories);
    } catch (err) {
      console.warn("[ai-orchestrator] memory retrieve failed", err);
    }
  }

  if (input.evolutionAware && input.brainName) {
    try {
      const { getActiveBrainVersion } = await import("./brain-evolution.server");
      rec.activeBrainVersion = await getActiveBrainVersion(input.brainName, input.flow);
      const { count } = await supabaseAdmin
        .from("nexora_brain_evolution_candidates" as never)
        .select("id", { count: "exact", head: true })
        .eq("brain", input.brainName)
        .eq("flow", input.flow)
        .eq("status", "approved");
      rec.approvedEvolutions = count ?? 0;
    } catch (err) {
      console.warn("[ai-orchestrator] evolution lookup failed", err);
    }
  }


  if (!input.dryRun) {
    logDecision({
      flow: input.flow,
      decision: "recommendation",
      reason: report.reasons.join(", ") || "default",
      modelSelected: rec.recommendedModel,
      profileSelected: rec.recommendedProfile,
      complexity: rec.complexity,
      meta: { pipeline: rec.pipeline, complexityScore: rec.complexityScore },
    });
  }

  return rec;
}

export interface DecisionInput {
  flow: string;
  decision: string;
  reason?: string;
  modelSelected?: string | null;
  profileSelected?: string | null;
  complexity?: string | null;
  meta?: Record<string, unknown>;
}

/** Fire-and-forget. Nunca lança. */
export function logDecision(input: DecisionInput): void {
  supabaseAdmin
    .from("nexora_ai_decisions" as never)
    .insert({
      flow: input.flow,
      decision: input.decision,
      reason: input.reason ?? null,
      model_selected: input.modelSelected ?? null,
      profile_selected: input.profileSelected ?? null,
      complexity: input.complexity ?? null,
      meta: (input.meta ?? {}) as unknown,
    } as never)
    .then(({ error }) => {
      if (error) console.warn("[ai-orchestrator] logDecision failed", error.message);
    });
}

export const AIOrchestrator = { orchestrateTask, logDecision };
