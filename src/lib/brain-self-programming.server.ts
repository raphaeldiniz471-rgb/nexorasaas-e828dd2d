/**
 * NEXORA — FASE 7.0 — SELF PROGRAMMING ARCHITECTURE
 *
 * Camada de autoevolução dos cérebros. Nunca aplica nada em produção.
 * Todas as saídas são propostas auditáveis persistidas em tabelas dedicadas.
 *
 * Compatível com: Quality Gate, Regression Guard, Freedom Controller,
 * Brain Core, Learning, Memory, Governance. Nenhum bypass.
 *
 * Capacidades:
 *  - Self Analysis / Critique / Reflection
 *  - Self Optimization / Refactoring / Strategy
 *  - Self Learning / Discovery / Planning
 *  - Self Simulation / Validation / Evolution
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ---------- Types ----------

export interface ExecutionSnapshot {
  brain: string;
  flow?: string;
  executionRef?: string;
  input?: unknown;
  output?: unknown;
  metrics?: {
    qualityScore?: number;
    approved?: boolean;
    retries?: number;
    durationMs?: number;
    cost?: number;
  };
  issues?: string[];
  reusableHits?: string[];
}

export interface SelfAnalysisResult {
  id?: string;
  didWell: string[];
  didWrong: string[];
  couldImprove: string[];
  lessons: string[];
  repeatedErrors: string[];
  wastedKnowledge: string[];
  reusableHits: string[];
  score: number;
}

export interface StrategyProposal {
  brain: string;
  name: string;
  description: string;
  kind: "strategy" | "heuristic" | "flow" | "rule" | "component" | "specialist";
  rationale: string;
  payload?: Record<string, unknown>;
  confidence?: number;
}

export interface RefactorProposal {
  brain: string;
  target: string;
  suggestion: string;
  reason: string;
  impact: number;
  risk: number;
  rollback?: string;
  evidence?: Record<string, unknown>;
}

export interface ReasoningModelProposal {
  brain: string;
  name: string;
  kind:
    | "chain" | "tree" | "graph" | "component" | "constraint"
    | "goal" | "validation" | "optimization" | "planning" | "decision";
  description: string;
  definition: Record<string, unknown>;
}

// ---------- Helpers ----------

function clamp(n: number, min = 0, max = 100): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

async function safeInsert(table: string, row: Record<string, unknown>): Promise<string | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from(table as never)
      .insert(row as never)
      .select("id")
      .maybeSingle();
    if (error) {
      console.warn(`[self-programming] insert ${table} failed`, error.message);
      return null;
    }
    return (data as { id?: string } | null)?.id ?? null;
  } catch (e) {
    console.warn(`[self-programming] insert ${table} threw`, (e as Error).message);
    return null;
  }
}

// ---------- Reflection Engine ----------

/**
 * Analisa uma execução recém-completada e produz insight interno.
 * Puramente heurístico. Persiste em nexora_brain_self_analysis.
 */
export async function selfAnalyze(snap: ExecutionSnapshot): Promise<SelfAnalysisResult> {
  const q = snap.metrics?.qualityScore ?? 0;
  const approved = snap.metrics?.approved === true;
  const retries = snap.metrics?.retries ?? 0;
  const issues = snap.issues ?? [];

  const didWell: string[] = [];
  const didWrong: string[] = [];
  const couldImprove: string[] = [];
  const lessons: string[] = [];

  if (approved) didWell.push("Execução aprovada pelo Quality Gate");
  if (q >= 80) didWell.push(`Qualidade alta (${q})`);
  if (retries === 0 && approved) didWell.push("Aprovado sem retries");
  if ((snap.reusableHits ?? []).length) didWell.push(`Reutilizou ${(snap.reusableHits ?? []).length} artefatos`);

  if (!approved) didWrong.push("Execução não aprovada");
  if (retries > 1) didWrong.push(`Excesso de retries (${retries})`);
  if (q < 60) didWrong.push(`Qualidade baixa (${q})`);
  for (const i of issues.slice(0, 5)) didWrong.push(`Issue: ${i}`);

  if (q < 80) couldImprove.push("Elevar score de qualidade para ≥80");
  if (retries > 0) couldImprove.push("Reduzir retries com melhor plano inicial");
  if ((snap.reusableHits ?? []).length === 0) couldImprove.push("Buscar reutilização de conhecimento existente");

  if (issues.length) lessons.push(`Padrão de falha: ${issues[0]}`);
  if (approved && q >= 85) lessons.push("Estratégia atual é forte candidata a template");

  const score = clamp((q * 0.7) + (approved ? 20 : 0) - retries * 5);

  const id = await safeInsert("nexora_brain_self_analysis", {
    brain: snap.brain,
    flow: snap.flow ?? null,
    execution_ref: snap.executionRef ?? null,
    did_well: didWell,
    did_wrong: didWrong,
    could_improve: couldImprove,
    lessons,
    repeated_errors: [],
    wasted_knowledge: [],
    reusable_hits: snap.reusableHits ?? [],
    score,
    metadata: { metrics: snap.metrics ?? {} },
  });

  return {
    id: id ?? undefined,
    didWell,
    didWrong,
    couldImprove,
    lessons,
    repeatedErrors: [],
    wastedKnowledge: [],
    reusableHits: snap.reusableHits ?? [],
    score,
  };
}

/**
 * Descobre padrões recorrentes olhando análises recentes do cérebro.
 * Persiste reflections em nexora_brain_reflections (upsert por finding).
 */
export async function reflect(brain: string, windowSize = 30): Promise<number> {
  try {
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_self_analysis" as never)
      .select("did_wrong, could_improve, lessons")
      .eq("brain", brain)
      .order("created_at", { ascending: false })
      .limit(windowSize);
    if (error || !data) return 0;

    const freq = new Map<string, { kind: string; count: number }>();
    for (const row of data as unknown as Array<{ did_wrong: string[]; could_improve: string[]; lessons: string[] }>) {
      for (const s of row.did_wrong ?? []) {
        const k = `err::${s}`; const cur = freq.get(k); freq.set(k, { kind: "repeated_error", count: (cur?.count ?? 0) + 1 });
      }
      for (const s of row.could_improve ?? []) {
        const k = `imp::${s}`; const cur = freq.get(k); freq.set(k, { kind: "improvement", count: (cur?.count ?? 0) + 1 });
      }
    }

    let inserted = 0;
    for (const [key, val] of freq) {
      if (val.count < 3) continue; // só reflete quando é padrão
      const finding = key.slice(5);
      const impact = clamp(val.count * 10);
      await safeInsert("nexora_brain_reflections", {
        brain,
        kind: val.kind,
        finding,
        frequency: val.count,
        impact,
        evidence: { window: windowSize },
      });
      inserted++;
    }
    return inserted;
  } catch (e) {
    console.warn("[self-programming] reflect failed", (e as Error).message);
    return 0;
  }
}

// ---------- Strategy Engine ----------

export async function proposeStrategy(p: StrategyProposal): Promise<string | null> {
  return safeInsert("nexora_brain_strategies", {
    brain: p.brain,
    name: p.name,
    description: p.description,
    kind: p.kind,
    rationale: p.rationale,
    payload: p.payload ?? {},
    confidence: clamp(p.confidence ?? 50) / 100,
    status: "proposed",
  });
}

// ---------- Refactor Engine ----------

export async function proposeRefactor(p: RefactorProposal): Promise<string | null> {
  return safeInsert("nexora_brain_refactors", {
    brain: p.brain,
    target: p.target,
    suggestion: p.suggestion,
    reason: p.reason,
    impact: clamp(p.impact),
    risk: clamp(p.risk),
    rollback: p.rollback ?? null,
    evidence: p.evidence ?? {},
    status: "proposed",
  });
}

// ---------- Reasoning Model Engine ----------

export async function proposeReasoningModel(p: ReasoningModelProposal): Promise<string | null> {
  return safeInsert("nexora_brain_reasoning_models", {
    brain: p.brain,
    name: p.name,
    kind: p.kind,
    description: p.description,
    definition: p.definition,
    status: "proposed",
  });
}

/**
 * Compara dois modelos de raciocínio e propõe promoção se um superar o outro
 * de forma estável. Nunca aplica automaticamente.
 */
export async function compareReasoningModels(brain: string, aId: string, bId: string): Promise<{
  winner: string | null;
  proposalId: string | null;
}> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_reasoning_models" as never)
    .select("id, quality, precision, speed, success_count, failure_count, confidence")
    .in("id", [aId, bId]);
  const rows = (data ?? []) as unknown as Array<{
    id: string; quality: number; precision: number; speed: number;
    success_count: number; failure_count: number; confidence: number;
  }>;
  if (rows.length !== 2) return { winner: null, proposalId: null };
  const score = (r: typeof rows[number]) =>
    r.quality * 0.4 + r.precision * 0.3 + r.confidence * 20 + Math.log1p(r.success_count) * 3 - Math.log1p(r.failure_count) * 3;
  const [a, b] = rows;
  const sA = score(a); const sB = score(b);
  const winner = sA === sB ? null : sA > sB ? a.id : b.id;
  const loser = winner === a.id ? b.id : a.id;
  if (!winner) return { winner: null, proposalId: null };
  const proposalId = await safeInsert("nexora_brain_self_programming", {
    brain,
    action: "reasoning_model_promotion_proposal",
    summary: `Modelo ${winner} superou ${loser}`,
    payload: { winner, loser, scores: { a: sA, b: sB } },
    justification: "Métricas comparadas favorecem o vencedor",
    confidence: 0.7,
    impact: 40,
    risk: 20,
    rollback: "Manter modelo anterior ativo",
    status: "proposed",
  });
  return { winner, proposalId };
}

// ---------- Meta Learning ----------

export async function recordMetaStrategy(input: {
  brain: string;
  dimension: string;
  finding: string;
  bestOption?: string;
  worstOption?: string;
  metrics?: Record<string, unknown>;
  samples?: number;
  confidence?: number;
}): Promise<string | null> {
  return safeInsert("nexora_brain_meta_strategies", {
    brain: input.brain,
    dimension: input.dimension,
    finding: input.finding,
    best_option: input.bestOption ?? null,
    worst_option: input.worstOption ?? null,
    metrics: input.metrics ?? {},
    samples: input.samples ?? 0,
    confidence: clamp((input.confidence ?? 50)) / 100,
  });
}

// ---------- Improvement Cycle ----------

/**
 * Ciclo: Observe → Think → Reflect → Improve → Simulate → Validate → Learn.
 * Registra cada fase. Nunca promove nada — apenas propõe.
 */
export async function runImprovementCycle(snap: ExecutionSnapshot): Promise<{
  cycleId: string | null;
  analysis: SelfAnalysisResult;
  reflections: number;
  proposals: string[];
}> {
  // Observe
  const observation = { metrics: snap.metrics ?? {}, issues: snap.issues ?? [] };

  // Think + Reflect (self analyze)
  const analysis = await selfAnalyze(snap);
  const reflections = await reflect(snap.brain, 30);

  // Improve — gera propostas se score baixo
  const proposals: string[] = [];
  if (analysis.score < 70) {
    const sid = await proposeStrategy({
      brain: snap.brain,
      name: `auto-strategy-${Date.now()}`,
      description: "Estratégia derivada de autoanálise: focar reutilização e reduzir retries",
      kind: "strategy",
      rationale: analysis.couldImprove.join("; ") || "Score abaixo do alvo",
      payload: { source: "self-programming", couldImprove: analysis.couldImprove },
      confidence: 55,
    });
    if (sid) proposals.push(sid);
  }
  if ((snap.metrics?.retries ?? 0) > 1) {
    const rid = await proposeRefactor({
      brain: snap.brain,
      target: `flow:${snap.flow ?? "unknown"}`,
      suggestion: "Reorganizar plano inicial para reduzir retries",
      reason: `Retries observados: ${snap.metrics?.retries}`,
      impact: 50,
      risk: 20,
      rollback: "Manter fluxo atual",
    });
    if (rid) proposals.push(rid);
  }

  // Simulate + Validate + Learn — placeholders auditáveis (nada aplica em prod)
  const cycleId = await safeInsert("nexora_brain_improvement_cycles", {
    brain: snap.brain,
    phase: "completed",
    observation,
    thought: { score: analysis.score, lessons: analysis.lessons },
    reflection: { reflections },
    improvement: { proposals },
    simulation: { pending: true },
    validation: { pending: true },
    learned: { score: analysis.score },
    score: analysis.score,
    status: "proposed",
  });

  return { cycleId, analysis, reflections, proposals };
}

// ---------- Dashboard aggregation ----------

export async function selfProgrammingDashboard(limit = 10): Promise<{
  topEvolving: Array<{ brain: string; cycles: number; avgScore: number }>;
  strategies: number;
  reasoningModels: number;
  refactors: number;
  cycles: number;
}> {
  const [cycles, strategies, models, refactors] = await Promise.all([
    supabaseAdmin.from("nexora_brain_improvement_cycles" as never).select("brain, score", { count: "exact" }).limit(500),
    supabaseAdmin.from("nexora_brain_strategies" as never).select("id", { count: "exact", head: true }),
    supabaseAdmin.from("nexora_brain_reasoning_models" as never).select("id", { count: "exact", head: true }),
    supabaseAdmin.from("nexora_brain_refactors" as never).select("id", { count: "exact", head: true }),
  ]);

  const agg = new Map<string, { cycles: number; total: number }>();
  for (const r of (cycles.data ?? []) as unknown as Array<{ brain: string; score: number }>) {
    const cur = agg.get(r.brain) ?? { cycles: 0, total: 0 };
    cur.cycles += 1;
    cur.total += Number(r.score ?? 0);
    agg.set(r.brain, cur);
  }
  const topEvolving = Array.from(agg.entries())
    .map(([brain, v]) => ({ brain, cycles: v.cycles, avgScore: v.cycles ? Math.round(v.total / v.cycles) : 0 }))
    .sort((a, b) => b.cycles - a.cycles)
    .slice(0, limit);

  return {
    topEvolving,
    strategies: strategies.count ?? 0,
    reasoningModels: models.count ?? 0,
    refactors: refactors.count ?? 0,
    cycles: cycles.count ?? 0,
  };
}

export const BrainSelfProgramming = {
  selfAnalyze,
  reflect,
  proposeStrategy,
  proposeRefactor,
  proposeReasoningModel,
  compareReasoningModels,
  recordMetaStrategy,
  runImprovementCycle,
  selfProgrammingDashboard,
};
