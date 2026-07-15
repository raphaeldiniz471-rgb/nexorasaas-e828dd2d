/**
 * NEXORA 6.3 — AUTONOMOUS BRAIN REASONING & DISCOVERY ENGINE
 *
 * Liberdade controlada: cérebros pensam, criam hipóteses, simulam e propõem
 * candidatos — mas NADA entra em produção sem passar pelo Curator + Freedom Controller.
 *
 * Sub-motores (in-file, sem overhead):
 *  - Reasoning: decompõe problema, identifica lacunas, escolhe alternativa
 *  - Hypothesis: gera hipóteses quando conhecimento é insuficiente
 *  - Simulation: avalia qualidade/risco antes de aceitar
 *  - Discovery/Creativity: combina componentes e propõe estruturas novas
 *  - SelfEvaluation: registra reflexão pós-execução
 *  - Curator: valida, dedup, aprova ou rejeita candidatos
 *  - FreedomController: decide autonomia com base em confiança histórica
 *  - Autonomy: mantém scorecard de cada cérebro
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { extractComponent } from "@/lib/brain-knowledge-construction.server";

export type FreedomLevel = "restricted" | "supervised" | "trusted" | "autonomous";

interface ReasoningInput {
  brainName: string;
  task: string;
  availableKnowledge: {
    componentIds?: string[];
    patternIds?: string[];
    templateIds?: string[];
    memoryCount?: number;
  };
  nativeScore: number; // do nativeInfer
}

export interface ReasoningResult {
  traceId?: string;
  gaps: string[];
  needsHypothesis: boolean;
  confidence: number;
}

const HYPOTHESIS_THRESHOLD = 0.55; // abaixo disso o cérebro raciocina para preencher lacuna.
const AUTO_APPROVE_THRESHOLD = 0.82;
const REJECT_THRESHOLD = 0.35;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3);
}

/** Reasoning Engine — trilha auditável, sem chamada externa. */
export async function reason(input: ReasoningInput): Promise<ReasoningResult> {
  const tokens = tokenize(input.task);
  const parts = tokens.slice(0, 6).map((t) => ({ token: t }));

  const gaps: string[] = [];
  if (!input.availableKnowledge.componentIds?.length) gaps.push("no_component_match");
  if (!input.availableKnowledge.patternIds?.length) gaps.push("no_pattern_match");
  if (!input.availableKnowledge.templateIds?.length) gaps.push("no_template_match");
  if ((input.availableKnowledge.memoryCount ?? 0) < 2) gaps.push("thin_memory");

  const alternatives = [
    { strategy: "reuse_component", viable: !!input.availableKnowledge.componentIds?.length },
    { strategy: "combine_patterns", viable: (input.availableKnowledge.patternIds?.length ?? 0) > 1 },
    { strategy: "generate_hypothesis", viable: input.nativeScore < HYPOTHESIS_THRESHOLD },
  ];
  const chosen = alternatives.find((a) => a.viable) ?? alternatives[2];
  const confidence = Math.min(1, input.nativeScore + 0.15 * (4 - gaps.length));
  const needsHypothesis = input.nativeScore < HYPOTHESIS_THRESHOLD;

  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_reasoning_traces" as never)
      .insert({
        brain_name: input.brainName,
        task: input.task.slice(0, 4000),
        problem: input.task.slice(0, 500),
        parts,
        gaps,
        alternatives,
        chosen,
        justification: needsHypothesis
          ? "Knowledge insuficiente — gerar hipótese"
          : `Estratégia ${chosen.strategy} suficiente`,
        confidence,
      } as never)
      .select("id")
      .single();
    const traceId = (data as { id?: string } | null)?.id;
    return { traceId, gaps, needsHypothesis, confidence };
  } catch (err) {
    console.warn("[reasoning] trace failed", err);
    return { gaps, needsHypothesis, confidence };
  }
}

/** Hypothesis Engine — cria uma hipótese quando faltar conhecimento. */
export async function createHypothesis(input: {
  brainName: string;
  traceId?: string;
  task: string;
  proposedOutput: string;
  evidence: unknown[];
  quality: number;
}): Promise<string | undefined> {
  try {
    const confidence = Math.max(0.2, Math.min(0.95, input.quality));
    const impact = Math.min(1, input.proposedOutput.length / 2000);
    const complexity = Math.min(1, tokenize(input.task).length / 30);
    const success = confidence * (1 - complexity * 0.3);
    const { data } = await supabaseAdmin
      .from("nexora_brain_hypotheses" as never)
      .insert({
        brain_name: input.brainName,
        reasoning_trace_id: input.traceId ?? null,
        objective: input.task.slice(0, 500),
        premises: [{ text: "output insuficiente na biblioteca" }],
        evidence: input.evidence.slice(0, 10),
        pros: [{ text: "amplia cobertura nativa" }],
        cons: [{ text: "necessita simulação" }],
        confidence,
        impact,
        complexity,
        success_probability: success,
        status: "pending",
      } as never)
      .select("id")
      .single();
    return (data as { id?: string } | null)?.id;
  } catch (err) {
    console.warn("[hypothesis] create failed", err);
    return undefined;
  }
}

/** Simulation Engine — estimativa leve baseada em heurísticas de qualidade. */
export function simulate(input: {
  proposedOutput: string;
  quality: number;
  complexity: number;
}): { score: number; risks: string[]; passed: boolean } {
  const risks: string[] = [];
  if (input.proposedOutput.length < 60) risks.push("output_too_short");
  if (input.complexity > 0.85) risks.push("high_complexity");
  const score = Math.max(0, Math.min(1, input.quality * 0.7 + (1 - input.complexity) * 0.3));
  return { score, risks, passed: score >= 0.5 && risks.length <= 1 };
}

/** Curator — grava candidato e decide destino baseado em confiança + simulação. */
export async function proposeCandidate(input: {
  brainName: string;
  hypothesisId?: string;
  kind: "component" | "pattern" | "template" | "rule" | "heuristic" | "flow" | "structure";
  name: string;
  body: string;
  origin?: string;
  usedComponents?: string[];
  quality: number;
  freedom: FreedomLevel;
}): Promise<{ candidateId?: string; status: string; promotedComponentId?: string }> {
  const sim = simulate({
    proposedOutput: input.body,
    quality: input.quality,
    complexity: Math.min(1, input.body.length / 8000),
  });
  const confidence = sim.score;
  let status: "pending" | "approved" | "rejected" | "promoted" = "pending";

  if (confidence < REJECT_THRESHOLD) status = "rejected";
  else if (input.freedom === "autonomous" && confidence >= AUTO_APPROVE_THRESHOLD && sim.passed) status = "promoted";
  else if (input.freedom === "trusted" && confidence >= AUTO_APPROVE_THRESHOLD + 0.05 && sim.passed) status = "approved";

  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_knowledge_candidates" as never)
      .insert({
        brain_name: input.brainName,
        hypothesis_id: input.hypothesisId ?? null,
        kind: input.kind,
        name: input.name.slice(0, 160),
        body: input.body.slice(0, 12000),
        origin: input.origin ?? "reasoning",
        evidence: [],
        simulation: sim,
        used_components: input.usedComponents ?? [],
        risks: sim.risks.map((r) => ({ code: r })),
        quality: input.quality,
        confidence,
        status,
      } as never)
      .select("id")
      .single();
    const candidateId = (data as { id?: string } | null)?.id;

    let promotedComponentId: string | undefined;
    if (status === "promoted" && input.kind === "component") {
      const ext = await extractComponent({
        brainName: input.brainName,
        task: input.name,
        output: input.body,
        quality: input.quality,
      });
      promotedComponentId = ext.componentId;
      if (candidateId && promotedComponentId) {
        await supabaseAdmin
          .from("nexora_brain_knowledge_candidates" as never)
          .update({ promoted_ref: promotedComponentId, updated_at: new Date().toISOString() } as never)
          .eq("id", candidateId);
      }
    }
    return { candidateId, status, promotedComponentId };
  } catch (err) {
    console.warn("[curator] candidate failed", err);
    return { status: "error" };
  }
}

/** Freedom Controller — nível de autonomia baseado em histórico. */
export async function freedomLevel(brainName: string): Promise<FreedomLevel> {
  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_autonomy" as never)
      .select("freedom_level, autonomy_score")
      .eq("brain_name", brainName)
      .maybeSingle();
    const row = data as { freedom_level?: FreedomLevel; autonomy_score?: number } | null;
    return row?.freedom_level ?? "restricted";
  } catch {
    return "restricted";
  }
}

/** Self Evaluation + Autonomy scorecard update. */
export async function selfEvaluate(input: {
  brainName: string;
  wasNative: boolean;
  quality: number;
  hypothesisCreated?: boolean;
  candidatePromoted?: boolean;
  candidateRejected?: boolean;
  collaborated?: boolean;
}): Promise<void> {
  try {
    const { data: cur } = await supabaseAdmin
      .from("nexora_brain_autonomy" as never)
      .select("*")
      .eq("brain_name", input.brainName)
      .maybeSingle();
    const row = (cur ?? {}) as Record<string, number | string | undefined>;
    const total = ((row.hypotheses_created as number) ?? 0)
      + ((row.hypotheses_approved as number) ?? 0)
      + ((row.hypotheses_rejected as number) ?? 0)
      + 1;
    const bump = (prev: number | undefined, add: number) =>
      Math.max(0, Math.min(1, ((prev ?? 0) * (total - 1) + add) / total));

    const specialization = bump(row.specialization as number, input.wasNative ? 1 : 0.3);
    const creativity = bump(row.creativity as number, input.hypothesisCreated ? 1 : 0.1);
    const precision = bump(row.precision as number, input.quality);
    const reuse = bump(row.reuse as number, input.wasNative ? 0.8 : 0.2);
    const discovery = bump(row.discovery as number, input.candidatePromoted ? 1 : 0);
    const learning = bump(row.learning as number, input.quality > 0.7 ? 0.8 : 0.3);
    const collaboration = bump(row.collaboration as number, input.collaborated ? 1 : 0.2);
    const independence = bump(row.independence as number, input.wasNative ? 1 : 0);
    const autonomy = (specialization + creativity + precision + reuse + discovery + learning + collaboration + independence) / 8;

    let freedom: FreedomLevel = "restricted";
    if (autonomy >= 0.8) freedom = "autonomous";
    else if (autonomy >= 0.6) freedom = "trusted";
    else if (autonomy >= 0.4) freedom = "supervised";

    await supabaseAdmin.from("nexora_brain_autonomy" as never).upsert(
      {
        brain_name: input.brainName,
        specialization, creativity, precision, reuse,
        discovery, learning, collaboration, independence,
        autonomy_score: autonomy,
        freedom_level: freedom,
        hypotheses_created: ((row.hypotheses_created as number) ?? 0) + (input.hypothesisCreated ? 1 : 0),
        hypotheses_approved: ((row.hypotheses_approved as number) ?? 0) + (input.candidatePromoted ? 1 : 0),
        hypotheses_rejected: ((row.hypotheses_rejected as number) ?? 0) + (input.candidateRejected ? 1 : 0),
        candidates_promoted: ((row.candidates_promoted as number) ?? 0) + (input.candidatePromoted ? 1 : 0),
        updated_at: new Date().toISOString(),
      } as never,
      { onConflict: "brain_name" } as never,
    );
  } catch (err) {
    console.warn("[autonomy] self-eval failed", err);
  }
}

export const brainReasoningEngine = {
  reason,
  createHypothesis,
  simulate,
  proposeCandidate,
  freedomLevel,
  selfEvaluate,
  HYPOTHESIS_THRESHOLD,
};
