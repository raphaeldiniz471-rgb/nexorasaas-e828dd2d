/**
 * NEXORA — FASE 7.1 — COGNITIVE CORE (BRAIN MIND ARCHITECTURE)
 *
 * Núcleo cognitivo por cérebro. Puramente nativo, sem IA externa.
 * O AI Gateway continua disponível como fallback quando confiança < threshold.
 *
 * Pipeline: Perception → Attention → WorkingMemory → Goals → Planning →
 * Reasoning → KnowledgeComposer → Decision → Validation → SelfVerification → Response.
 *
 * Não altera nenhum sistema existente. Apenas expande. Toda execução é auditável.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ---------------- Types ----------------

export interface CognitiveInput {
  brain: string;
  flow?: string;
  executionRef?: string;
  task: string;
  context?: Record<string, unknown>;
  knowledge?: {
    components?: Array<{ id: string; quality?: number }>;
    patterns?: Array<{ id: string; quality?: number }>;
    templates?: Array<{ id: string; quality?: number }>;
    heuristics?: string[];
    memories?: string[];
    reasoningTraces?: string[];
  };
}

export interface Perception {
  intent: string;
  domain: string;
  priority: number;
  risk: number;
  complexity: number;
  subtasks: string[];
  context: Record<string, unknown>;
}

export interface WorkingMemory {
  slots: Record<string, unknown>;
  size: number;
  efficiency: number;
}

export interface Attention {
  weights: Record<string, number>;
  threshold: number;
  focused: string[];
}

export interface Goal { name: string; weight: number; target: string; }

export interface Plan {
  steps: Array<{ order: number; task: string; deps: number[]; priority: number }>;
  dependencies: number[][];
  priority: number;
  quality: number;
}

export interface ReasoningCycle {
  cycle: number;
  action: "analyze" | "question" | "compare" | "refine" | "discard" | "improve";
  note: string;
  scoreDelta: number;
}

export interface Decision {
  choice: string;
  reason: string;
  confidence: number;
  alternatives: Array<{ option: string; score: number; rejectedFor: string }>;
  risks: string[];
  impact: number;
}

export interface Verification {
  resolvesProblem: boolean;
  hasConflict: boolean;
  hasInconsistency: boolean;
  betterAlternative: boolean;
  notes: string[];
  score: number;
  passed: boolean;
}

export interface CognitiveResult {
  brain: string;
  perception: Perception;
  attention: Attention;
  workingMemory: WorkingMemory;
  goals: Goal[];
  plan: Plan;
  reasoning: ReasoningCycle[];
  decision: Decision;
  verification: Verification;
  confidence: number;
  fallbackRequired: boolean;
  durationMs: number;
  stateId?: string;
}

// ---------------- Constants ----------------

const CONFIDENCE_FALLBACK_THRESHOLD = 0.62;
const ATTENTION_THRESHOLD = 0.35;
const MAX_REASONING_CYCLES = 4;

// Objetivos padrão por cérebro (extensível).
const BRAIN_GOALS: Record<string, Goal[]> = {
  code: [
    { name: "clean", weight: 0.9, target: "código limpo" },
    { name: "reusable", weight: 0.85, target: "reutilizável" },
    { name: "secure", weight: 1.0, target: "seguro" },
    { name: "performant", weight: 0.8, target: "performático" },
  ],
  seo: [{ name: "ranking", weight: 1.0, target: "maximizar ranking" }],
  html: [
    { name: "valid", weight: 1.0, target: "HTML válido" },
    { name: "semantic", weight: 0.95, target: "semântico" },
  ],
  copy: [
    { name: "clarity", weight: 0.9, target: "clareza" },
    { name: "conversion", weight: 0.9, target: "conversão" },
  ],
  design: [
    { name: "aesthetic", weight: 0.85, target: "estética premium" },
    { name: "consistency", weight: 0.95, target: "consistência" },
  ],
};

function goalsFor(brain: string): Goal[] {
  return BRAIN_GOALS[brain.toLowerCase()] ?? [
    { name: "quality", weight: 0.9, target: "alta qualidade" },
    { name: "correctness", weight: 1.0, target: "correção" },
  ];
}

// ---------------- Engines ----------------

const KEYWORDS = {
  security: ["auth", "senha", "token", "rls", "policy", "hash", "secret"],
  performance: ["lento", "otimizar", "performance", "cache", "índice", "query"],
  ui: ["ui", "botão", "layout", "tela", "componente", "form", "modal"],
  data: ["sql", "tabela", "supabase", "migration", "schema", "coluna"],
  seo: ["seo", "meta", "og:", "sitemap", "ranking", "keyword"],
};

function perceive(input: CognitiveInput): Perception {
  const text = String(input.task ?? "").toLowerCase();
  const subtasks = text
    .split(/[.;\n]|\se\s|,\s/)
    .map((s) => s.trim())
    .filter((s) => s.length > 6)
    .slice(0, 8);
  let domain = "general";
  let risk = 20;
  for (const [dom, kws] of Object.entries(KEYWORDS)) {
    const hits = kws.filter((k) => text.includes(k)).length;
    if (hits > 0) { domain = dom; risk = Math.min(100, 20 + hits * 15); break; }
  }
  const complexity = Math.min(100, subtasks.length * 12 + Math.min(50, Math.floor(text.length / 40)));
  const priority = /urgent|crít|prioridade|falha|bug|quebrad/i.test(text) ? 90 : 50;
  const intent =
    /^(criar|adicionar|gerar)/i.test(text) ? "create" :
    /^(atualizar|editar|modificar|corrigir)/i.test(text) ? "update" :
    /^(remover|deletar|excluir)/i.test(text) ? "delete" :
    /^(analisar|verificar|revisar)/i.test(text) ? "analyze" : "resolve";
  return { intent, domain, priority, risk, complexity, subtasks, context: input.context ?? {} };
}

function attend(perception: Perception, input: CognitiveInput): Attention {
  const weights: Record<string, number> = {};
  weights.task = 1;
  weights.domain = perception.domain === "general" ? 0.4 : 0.9;
  weights.risk = perception.risk / 100;
  weights.complexity = perception.complexity / 100;
  weights.subtasks = Math.min(1, perception.subtasks.length / 4);
  weights.knowledge = input.knowledge
    ? Math.min(1, Object.values(input.knowledge).reduce<number>((a, v) => a + (Array.isArray(v) ? v.length : 0), 0) / 10)
    : 0.2;
  const focused = Object.entries(weights)
    .filter(([, w]) => w >= ATTENTION_THRESHOLD)
    .map(([k]) => k);
  return { weights, threshold: ATTENTION_THRESHOLD, focused };
}

function buildWorkingMemory(input: CognitiveInput, perception: Perception, attention: Attention): WorkingMemory {
  const slots: Record<string, unknown> = {};
  for (const k of attention.focused) {
    if (k === "task") slots.task = input.task;
    else if (k === "domain") slots.domain = perception.domain;
    else if (k === "subtasks") slots.subtasks = perception.subtasks;
    else if (k === "knowledge") slots.knowledge = input.knowledge ?? {};
    else if (k === "risk") slots.risk = perception.risk;
    else if (k === "complexity") slots.complexity = perception.complexity;
  }
  const size = Object.keys(slots).length;
  const efficiency = size === 0 ? 0 : Math.min(1, attention.focused.length / Math.max(1, Object.keys(attention.weights).length));
  return { slots, size, efficiency };
}

function planTask(perception: Perception, goals: Goal[]): Plan {
  const base = perception.subtasks.length ? perception.subtasks : [perception.intent];
  const steps = base.map((task, i) => ({
    order: i,
    task,
    deps: i === 0 ? [] : [i - 1],
    priority: perception.priority - i * 2,
  }));
  const quality = Math.min(100, 40 + goals.length * 8 + steps.length * 6);
  const dependencies = steps.map((s) => s.deps);
  return { steps, dependencies, priority: perception.priority, quality };
}

function reason(plan: Plan, perception: Perception): ReasoningCycle[] {
  const cycles: ReasoningCycle[] = [];
  const complexity = perception.complexity;
  const target = Math.min(MAX_REASONING_CYCLES, 1 + Math.floor(complexity / 30));
  const actions: ReasoningCycle["action"][] = ["analyze", "compare", "refine", "improve"];
  for (let i = 0; i < target; i++) {
    cycles.push({
      cycle: i + 1,
      action: actions[i % actions.length],
      note: `Ciclo ${i + 1}: ${actions[i % actions.length]} sobre ${plan.steps.length} etapas (dom=${perception.domain})`,
      scoreDelta: Math.max(2, 15 - i * 3),
    });
  }
  return cycles;
}

function composeKnowledge(input: CognitiveInput): { reuseScore: number; sources: string[] } {
  const k = input.knowledge ?? {};
  const sources: string[] = [];
  let reuseScore = 0;
  const avg = (arr?: Array<{ quality?: number }>): number => {
    if (!arr || !arr.length) return 0;
    return arr.reduce((s, x) => s + (x.quality ?? 60), 0) / arr.length;
  };
  if (k.components?.length) { sources.push("components"); reuseScore += avg(k.components) * 0.35; }
  if (k.patterns?.length)   { sources.push("patterns");   reuseScore += avg(k.patterns) * 0.25; }
  if (k.templates?.length)  { sources.push("templates");  reuseScore += avg(k.templates) * 0.20; }
  if (k.heuristics?.length) { sources.push("heuristics"); reuseScore += Math.min(60, k.heuristics.length * 8); }
  if (k.memories?.length)   { sources.push("memories");   reuseScore += Math.min(50, k.memories.length * 5); }
  if (k.reasoningTraces?.length) { sources.push("reasoningTraces"); reuseScore += Math.min(40, k.reasoningTraces.length * 4); }
  return { reuseScore: Math.min(100, Math.round(reuseScore)), sources };
}

function decide(perception: Perception, plan: Plan, reasoning: ReasoningCycle[], reuseScore: number): Decision {
  const reasoningStrength = reasoning.reduce((s, c) => s + c.scoreDelta, 0);
  const rawConfidence =
    plan.quality * 0.35 +
    reuseScore * 0.30 +
    reasoningStrength * 0.15 +
    (100 - perception.risk) * 0.10 +
    (100 - perception.complexity) * 0.10;
  const confidence = Math.max(0, Math.min(1, rawConfidence / 100));
  const alternatives = [
    { option: "fallback_ai_gateway", score: 0.5, rejectedFor: "confiança nativa suficiente" },
    { option: "delegate_specialist", score: 0.55, rejectedFor: "plano interno cobre o domínio" },
  ];
  const risks: string[] = [];
  if (perception.risk >= 60) risks.push("domínio de risco alto");
  if (perception.complexity >= 70) risks.push("complexidade elevada");
  if (reuseScore < 30) risks.push("reutilização baixa");
  return {
    choice: "native_resolution",
    reason: `plan_q=${plan.quality}, reuse=${reuseScore}, reasoning=${reasoningStrength}`,
    confidence: Number(confidence.toFixed(3)),
    alternatives,
    risks,
    impact: Math.round((plan.quality + reuseScore) / 2),
  };
}

function verify(decision: Decision, perception: Perception, plan: Plan): Verification {
  const notes: string[] = [];
  const resolvesProblem = plan.steps.length > 0 && decision.confidence >= 0.5;
  const hasInconsistency = plan.steps.length === 0 && perception.subtasks.length > 0;
  const hasConflict = decision.risks.length >= 3;
  const betterAlternative = decision.confidence < CONFIDENCE_FALLBACK_THRESHOLD;
  if (!resolvesProblem) notes.push("Plano não resolve integralmente a percepção");
  if (hasInconsistency) notes.push("Subtarefas não refletidas no plano");
  if (hasConflict) notes.push("Múltiplos riscos simultâneos");
  if (betterAlternative) notes.push("Confiança abaixo do threshold — considerar fallback");
  const score = Math.round(
    (resolvesProblem ? 40 : 0) +
    (!hasInconsistency ? 25 : 0) +
    (!hasConflict ? 20 : 0) +
    (!betterAlternative ? 15 : 0),
  );
  return { resolvesProblem, hasConflict, hasInconsistency, betterAlternative, notes, score, passed: score >= 60 };
}

// ---------------- Metrics rollup ----------------

async function updateMetrics(result: CognitiveResult): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_metrics" as never)
      .select("*")
      .eq("brain", result.brain)
      .maybeSingle();
    const cur = (data ?? null) as unknown as {
      executions?: number; reasoning_depth?: number; planning_quality?: number;
      decision_quality?: number; attention_score?: number; working_memory_efficiency?: number;
      verification_rate?: number; native_resolution_rate?: number; fallback_rate?: number;
      confidence_average?: number; goal_completion_rate?: number;
    } | null;
    const n = (cur?.executions ?? 0) + 1;
    const ema = (prev: number, next: number) => Number(((prev * (n - 1) + next) / n).toFixed(4));
    const attScore = Object.values(result.attention.weights).reduce((a, b) => a + b, 0) /
      Math.max(1, Object.keys(result.attention.weights).length);
    const row = {
      brain: result.brain,
      executions: n,
      reasoning_depth: ema(cur?.reasoning_depth ?? 0, result.reasoning.length),
      planning_quality: ema(cur?.planning_quality ?? 0, result.plan.quality),
      decision_quality: ema(cur?.decision_quality ?? 0, result.decision.impact),
      attention_score: ema(cur?.attention_score ?? 0, attScore),
      working_memory_efficiency: ema(cur?.working_memory_efficiency ?? 0, result.workingMemory.efficiency),
      verification_rate: ema(cur?.verification_rate ?? 0, result.verification.passed ? 1 : 0),
      native_resolution_rate: ema(cur?.native_resolution_rate ?? 0, result.fallbackRequired ? 0 : 1),
      fallback_rate: ema(cur?.fallback_rate ?? 0, result.fallbackRequired ? 1 : 0),
      confidence_average: ema(cur?.confidence_average ?? 0, result.confidence),
      goal_completion_rate: ema(cur?.goal_completion_rate ?? 0, result.verification.passed ? 1 : 0),
      updated_at: new Date().toISOString(),
    };
    await supabaseAdmin.from("nexora_brain_metrics" as never).upsert(row as never, { onConflict: "brain" });
  } catch (e) {
    console.warn("[cognitive-core] metrics update failed", (e as Error).message);
  }
}

async function persist(input: CognitiveInput, result: CognitiveResult): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_cognitive_state" as never)
      .insert({
        brain: result.brain,
        flow: input.flow ?? null,
        execution_ref: input.executionRef ?? null,
        perception: result.perception,
        attention: result.attention,
        working_memory: result.workingMemory,
        goals: result.goals,
        plan: result.plan,
        reasoning: result.reasoning,
        decision: result.decision,
        verification: result.verification,
        confidence: result.confidence,
        fallback_used: result.fallbackRequired,
        duration_ms: result.durationMs,
      } as never)
      .select("id")
      .maybeSingle();

    const executionRef = input.executionRef ?? null;
    await Promise.all([
      supabaseAdmin.from("nexora_brain_perceptions" as never).insert({
        brain: result.brain, execution_ref: executionRef,
        intent: result.perception.intent, domain: result.perception.domain,
        priority: result.perception.priority, risk: result.perception.risk,
        complexity: result.perception.complexity, subtasks: result.perception.subtasks,
        context: result.perception.context,
      } as never),
      supabaseAdmin.from("nexora_brain_plans_internal" as never).insert({
        brain: result.brain, execution_ref: executionRef,
        steps: result.plan.steps, dependencies: result.plan.dependencies,
        priority: result.plan.priority, quality: result.plan.quality,
      } as never),
      supabaseAdmin.from("nexora_brain_decisions" as never).insert({
        brain: result.brain, execution_ref: executionRef,
        choice: result.decision.choice, reason: result.decision.reason,
        confidence: result.decision.confidence, alternatives: result.decision.alternatives,
        risks: result.decision.risks, impact: result.decision.impact,
      } as never),
      supabaseAdmin.from("nexora_brain_verifications" as never).insert({
        brain: result.brain, execution_ref: executionRef,
        resolves_problem: result.verification.resolvesProblem,
        has_conflict: result.verification.hasConflict,
        has_inconsistency: result.verification.hasInconsistency,
        better_alternative: result.verification.betterAlternative,
        notes: result.verification.notes, score: result.verification.score,
        passed: result.verification.passed,
      } as never),
    ]);
    return (data as { id?: string } | null)?.id ?? null;
  } catch (e) {
    console.warn("[cognitive-core] persist failed", (e as Error).message);
    return null;
  }
}

// ---------------- Public API ----------------

/**
 * Executa o pipeline cognitivo completo para um cérebro.
 * Nunca chama IA externa. Retorna fallbackRequired=true quando a confiança
 * é insuficiente ou a auto-verificação reprova.
 */
export async function think(input: CognitiveInput): Promise<CognitiveResult> {
  const started = Date.now();
  const perception = perceive(input);
  const attention = attend(perception, input);
  const workingMemory = buildWorkingMemory(input, perception, attention);
  const goals = goalsFor(input.brain);
  const plan = planTask(perception, goals);

  // Reasoning + eventual retry quando verificação falha
  let reasoning = reason(plan, perception);
  const { reuseScore } = composeKnowledge(input);
  let decision = decide(perception, plan, reasoning, reuseScore);
  let verification = verify(decision, perception, plan);

  if (!verification.passed) {
    // Novo ciclo de raciocínio (auto-verificação exige refinamento)
    reasoning = reasoning.concat(reason(plan, perception).map((c) => ({ ...c, cycle: c.cycle + reasoning.length })));
    decision = decide(perception, plan, reasoning, reuseScore);
    verification = verify(decision, perception, plan);
  }

  const confidence = Number(
    ((decision.confidence * 0.7) + (verification.score / 100) * 0.3).toFixed(3),
  );
  const fallbackRequired = confidence < CONFIDENCE_FALLBACK_THRESHOLD || !verification.passed;

  const result: CognitiveResult = {
    brain: input.brain,
    perception, attention, workingMemory, goals, plan, reasoning,
    decision, verification, confidence, fallbackRequired,
    durationMs: Date.now() - started,
  };

  const stateId = await persist(input, result);
  result.stateId = stateId ?? undefined;
  await updateMetrics(result);
  return result;
}

/**
 * Debate entre múltiplos especialistas. Cada participante fornece uma posição
 * com score. Persiste a resolução em nexora_brain_conflicts. Não aplica nada.
 */
export async function resolveConflict(input: {
  topic: string;
  positions: Array<{ brain: string; position: string; score: number; rationale?: string }>;
}): Promise<{ winner: string | null; justification: string; conflictId: string | null }> {
  if (!input.positions.length) return { winner: null, justification: "sem participantes", conflictId: null };
  const sorted = [...input.positions].sort((a, b) => b.score - a.score);
  const winner = sorted[0];
  const runnerUp = sorted[1];
  const margin = runnerUp ? winner.score - runnerUp.score : winner.score;
  const justification = `Vencedor "${winner.brain}" com score ${winner.score.toFixed(2)} (margem ${margin.toFixed(2)}). ${winner.rationale ?? ""}`.trim();
  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_conflicts" as never)
      .insert({
        topic: input.topic,
        participants: input.positions.map((p) => p.brain),
        positions: input.positions,
        winner: winner.brain,
        justification,
        score: winner.score,
        status: "resolved",
      } as never)
      .select("id")
      .maybeSingle();
    return { winner: winner.brain, justification, conflictId: (data as { id?: string } | null)?.id ?? null };
  } catch (e) {
    console.warn("[cognitive-core] conflict persist failed", (e as Error).message);
    return { winner: winner.brain, justification, conflictId: null };
  }
}

export const CONFIDENCE_THRESHOLD = CONFIDENCE_FALLBACK_THRESHOLD;

export const BrainCognitiveCore = {
  think,
  resolveConflict,
  CONFIDENCE_THRESHOLD,
};
