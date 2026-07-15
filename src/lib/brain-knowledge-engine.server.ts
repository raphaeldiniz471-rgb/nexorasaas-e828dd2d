/**
 * NEXORA — FASE 7.2 — AUTONOMOUS COGNITIVE KNOWLEDGE ENGINE
 *
 * Motor cognitivo de conhecimento próprio por cérebro. Puramente nativo.
 * Não altera Gateway, Quality Gate, Learning, Memory, Evolution, Freedom
 * Controller, Brain Core, Cognitive Core ou Self Programming.
 *
 * Todo conhecimento é criado com status "proposed" e segue o fluxo existente:
 *   Reasoning → Validation → Curator → Freedom Controller → Promotion → Audit.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ---------------- Types ----------------

export type RelationKind =
  | "depends_on" | "extends" | "replaces" | "improves"
  | "specializes" | "generalizes" | "conflicts_with"
  | "uses" | "creates" | "validates";

export interface ConceptInput {
  brain: string;
  name: string;
  description?: string;
  domain?: string;
  importance?: number;
  confidence?: number;
  examples?: string[];
  counterExamples?: string[];
  keywords?: string[];
}

export interface KnowledgeBlockInput {
  brain: string;
  category: string;
  name: string;
  description?: string;
  payload?: Record<string, unknown>;
  dependencies?: string[];
  quality?: number;
}

export interface ReasoningEntry {
  brain: string;
  title: string;
  domain?: string;
  steps: Array<Record<string, unknown>>;
  outcome?: string;
  quality: number;
  approved: boolean;
}

export interface ProblemInput {
  brain: string;
  title: string;
  cause?: string;
  context?: string;
  impact?: number;
  difficulty?: number;
  keywords?: string[];
}

export interface SolutionInput {
  brain: string;
  problemId?: string;
  name: string;
  prerequisites?: string[];
  pros?: string[];
  cons?: string[];
  quality?: number;
  worksWhen?: string[];
  failsWhen?: string[];
  avgTimeMs?: number;
}

export interface IndependenceMetrics {
  knowledge_independence: number;
  concept_quality: number;
  reasoning_quality: number;
  decision_quality: number;
  reuse_rate: number;
  generalization_rate: number;
  abstraction_score: number;
  composition_score: number;
  native_problem_solving: number;
  knowledge_depth: number;
}

// ---------------- Helpers ----------------

const clamp01 = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
const clamp100 = (n: number) => Math.max(0, Math.min(100, Math.round(Number.isFinite(n) ? n : 0)));

async function safe<T>(fn: () => Promise<T>, label: string): Promise<T | null> {
  try { return await fn(); } catch (e) {
    console.warn(`[knowledge-engine] ${label} failed`, (e as Error).message);
    return null;
  }
}

function tokens(text: string): string[] {
  return String(text ?? "").toLowerCase().split(/\W+/).filter((t) => t.length > 3);
}

function similarity(a: string, b: string): number {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

// ---------------- DiscoverConcepts / LinkConcepts ----------------

export async function discoverConcept(input: ConceptInput): Promise<string | null> {
  const row = {
    brain: input.brain,
    name: input.name,
    description: input.description ?? null,
    domain: input.domain ?? "general",
    importance: clamp01(input.importance ?? 0.5),
    confidence: clamp01(input.confidence ?? 0.5),
    quality: 0,
    examples: input.examples ?? [],
    counter_examples: input.counterExamples ?? [],
    keywords: input.keywords ?? [],
    status: "proposed",
  };
  const res = await safe(async () => {
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_concepts" as never)
      .upsert(row as never, { onConflict: "brain,name" })
      .select("id")
      .maybeSingle();
    if (error) throw error;
    return (data as { id?: string } | null)?.id ?? null;
  }, "discoverConcept");
  return res ?? null;
}

export async function linkConcepts(
  brain: string,
  fromId: string,
  toId: string,
  relation: RelationKind,
  weight = 1,
  evidence: Record<string, unknown> = {},
): Promise<boolean> {
  const ok = await safe(async () => {
    const { error } = await supabaseAdmin
      .from("nexora_brain_concept_relations" as never)
      .upsert(
        { brain, from_concept: fromId, to_concept: toId, relation, weight, evidence } as never,
        { onConflict: "brain,from_concept,to_concept,relation" },
      );
    if (error) throw error;
    return true;
  }, "linkConcepts");
  return Boolean(ok);
}

// ---------------- GeneralizeKnowledge ----------------

/**
 * Detecta grupos de conceitos semelhantes por Jaccard sobre keywords/nome/descrição
 * e propõe abstração em nexora_brain_generalizations. Nunca promove.
 */
export async function generalizeKnowledge(brain: string, threshold = 0.45): Promise<{ created: number }> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_concepts" as never)
    .select("id, name, description, domain, keywords")
    .eq("brain", brain)
    .limit(500);
  const rows = (data ?? []) as unknown as Array<{
    id: string; name: string; description: string | null; domain: string; keywords: string[];
  }>;
  const visited = new Set<string>();
  let created = 0;
  for (let i = 0; i < rows.length; i++) {
    if (visited.has(rows[i].id)) continue;
    const group = [rows[i]];
    const base = `${rows[i].name} ${rows[i].description ?? ""} ${(rows[i].keywords ?? []).join(" ")}`;
    for (let j = i + 1; j < rows.length; j++) {
      if (visited.has(rows[j].id)) continue;
      if (rows[j].domain !== rows[i].domain) continue;
      const other = `${rows[j].name} ${rows[j].description ?? ""} ${(rows[j].keywords ?? []).join(" ")}`;
      if (similarity(base, other) >= threshold) group.push(rows[j]);
    }
    if (group.length >= 3) {
      for (const g of group) visited.add(g.id);
      const abstraction = `Abstract:${rows[i].domain}:${rows[i].name.split(/\s+/)[0]}`;
      const inserted = await safe(async () => {
        const { error } = await supabaseAdmin
          .from("nexora_brain_generalizations" as never)
          .upsert(
            {
              brain,
              abstraction,
              sources: group.map((g) => g.id),
              domain: rows[i].domain,
              confidence: 0.6,
              quality: clamp100(group.length * 15),
              status: "proposed",
            } as never,
            { onConflict: "brain,abstraction" },
          );
        if (error) throw error;
        return true;
      }, "generalizeKnowledge");
      if (inserted) created++;
    }
  }
  return { created };
}

// ---------------- ExtractKnowledgeBlocks ----------------

export async function extractKnowledgeBlock(input: KnowledgeBlockInput): Promise<string | null> {
  return safe(async () => {
    const { data: existing } = await supabaseAdmin
      .from("nexora_brain_knowledge_blocks" as never)
      .select("id, version, quality")
      .eq("brain", input.brain)
      .eq("category", input.category)
      .eq("name", input.name)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextVersion = ((existing as { version?: number } | null)?.version ?? 0) + 1;
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_knowledge_blocks" as never)
      .insert({
        brain: input.brain,
        category: input.category,
        name: input.name,
        description: input.description ?? null,
        payload: input.payload ?? {},
        dependencies: input.dependencies ?? [],
        quality: clamp100(input.quality ?? 50),
        version: nextVersion,
        status: "proposed",
      } as never)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    return (data as { id?: string } | null)?.id ?? null;
  }, "extractKnowledgeBlock") ?? null;
}

// ---------------- Problem / Solution libraries ----------------

export async function recordProblem(input: ProblemInput): Promise<string | null> {
  return safe(async () => {
    const { data: existing } = await supabaseAdmin
      .from("nexora_brain_problem_library" as never)
      .select("id, frequency")
      .eq("brain", input.brain)
      .eq("title", input.title)
      .maybeSingle();
    if (existing) {
      const cur = existing as { id: string; frequency: number };
      await supabaseAdmin
        .from("nexora_brain_problem_library" as never)
        .update({ frequency: (cur.frequency ?? 0) + 1 } as never)
        .eq("id", cur.id);
      return cur.id;
    }
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_problem_library" as never)
      .insert({
        brain: input.brain,
        title: input.title,
        cause: input.cause ?? null,
        context: input.context ?? null,
        impact: clamp100(input.impact ?? 0),
        difficulty: clamp100(input.difficulty ?? 0),
        keywords: input.keywords ?? [],
      } as never)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    return (data as { id?: string } | null)?.id ?? null;
  }, "recordProblem") ?? null;
}

export async function recordSolution(input: SolutionInput): Promise<string | null> {
  return safe(async () => {
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_solution_library" as never)
      .insert({
        brain: input.brain,
        problem_id: input.problemId ?? null,
        name: input.name,
        prerequisites: input.prerequisites ?? [],
        pros: input.pros ?? [],
        cons: input.cons ?? [],
        quality: clamp100(input.quality ?? 50),
        works_when: input.worksWhen ?? [],
        fails_when: input.failsWhen ?? [],
        avg_time_ms: input.avgTimeMs ?? 0,
        status: "proposed",
      } as never)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    return (data as { id?: string } | null)?.id ?? null;
  }, "recordSolution") ?? null;
}

// ---------------- FindSimilarProblems / SuggestSolutions ----------------

export async function findSimilarProblems(brain: string, query: string, limit = 5): Promise<Array<{ id: string; title: string; score: number }>> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_problem_library" as never)
    .select("id, title, keywords, cause, context")
    .eq("brain", brain)
    .limit(200);
  const rows = (data ?? []) as unknown as Array<{ id: string; title: string; keywords: string[]; cause: string | null; context: string | null }>;
  return rows
    .map((r) => ({
      id: r.id,
      title: r.title,
      score: similarity(query, `${r.title} ${(r.keywords ?? []).join(" ")} ${r.cause ?? ""} ${r.context ?? ""}`),
    }))
    .filter((r) => r.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export async function suggestSolutions(brain: string, problemQuery: string, limit = 5): Promise<Array<{ id: string; name: string; quality: number; problemScore: number }>> {
  const problems = await findSimilarProblems(brain, problemQuery, 3);
  if (!problems.length) return [];
  const problemIds = problems.map((p) => p.id);
  const { data } = await supabaseAdmin
    .from("nexora_brain_solution_library" as never)
    .select("id, name, quality, problem_id")
    .eq("brain", brain)
    .in("problem_id", problemIds)
    .order("quality", { ascending: false })
    .limit(limit);
  const rows = (data ?? []) as unknown as Array<{ id: string; name: string; quality: number; problem_id: string }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    quality: r.quality,
    problemScore: problems.find((p) => p.id === r.problem_id)?.score ?? 0,
  }));
}

// ---------------- ComposeKnowledge ----------------

export async function composeKnowledge(brain: string, domain: string): Promise<{
  concepts: number; blocks: number; reasoning: number; decisions: number; solutions: number;
}> {
  const [c, b, r, d, s] = await Promise.all([
    supabaseAdmin.from("nexora_brain_concepts" as never).select("id", { count: "exact", head: true }).eq("brain", brain).eq("domain", domain),
    supabaseAdmin.from("nexora_brain_knowledge_blocks" as never).select("id", { count: "exact", head: true }).eq("brain", brain).eq("category", domain),
    supabaseAdmin.from("nexora_brain_reasoning_library" as never).select("id", { count: "exact", head: true }).eq("brain", brain).eq("domain", domain).eq("approved", true),
    supabaseAdmin.from("nexora_brain_decision_patterns" as never).select("id", { count: "exact", head: true }).eq("brain", brain),
    supabaseAdmin.from("nexora_brain_solution_library" as never).select("id", { count: "exact", head: true }).eq("brain", brain),
  ]);
  return {
    concepts: c.count ?? 0,
    blocks: b.count ?? 0,
    reasoning: r.count ?? 0,
    decisions: d.count ?? 0,
    solutions: s.count ?? 0,
  };
}

// ---------------- Reasoning + Decision libraries ----------------

export async function saveReasoning(entry: ReasoningEntry): Promise<string | null> {
  if (!entry.approved || entry.quality < 60) return null; // nunca salvar raciocínios ruins
  return safe(async () => {
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_reasoning_library" as never)
      .insert({
        brain: entry.brain,
        title: entry.title,
        domain: entry.domain ?? null,
        steps: entry.steps,
        outcome: entry.outcome ?? null,
        quality: clamp100(entry.quality),
        approved: true,
      } as never)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    return (data as { id?: string } | null)?.id ?? null;
  }, "saveReasoning") ?? null;
}

export async function saveDecisionPattern(input: {
  brain: string;
  context?: string;
  decision: string;
  reason?: string;
  alternatives?: unknown[];
  risks?: string[];
  benefits?: string[];
  outcome?: string;
  quality?: number;
}): Promise<string | null> {
  return safe(async () => {
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_decision_patterns" as never)
      .insert({
        brain: input.brain,
        context: input.context ?? null,
        decision: input.decision,
        reason: input.reason ?? null,
        alternatives: input.alternatives ?? [],
        risks: input.risks ?? [],
        benefits: input.benefits ?? [],
        outcome: input.outcome ?? null,
        quality: clamp100(input.quality ?? 60),
      } as never)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    return (data as { id?: string } | null)?.id ?? null;
  }, "saveDecisionPattern") ?? null;
}

// ---------------- Evaluate / Optimize / Promote ----------------

export async function evaluateKnowledge(brain: string): Promise<IndependenceMetrics> {
  const [concepts, blocks, reasoning, decisions, generalizations, solutions] = await Promise.all([
    supabaseAdmin.from("nexora_brain_concepts" as never).select("quality, usage_count").eq("brain", brain).limit(500),
    supabaseAdmin.from("nexora_brain_knowledge_blocks" as never).select("quality, usage_count, status").eq("brain", brain).limit(500),
    supabaseAdmin.from("nexora_brain_reasoning_library" as never).select("quality").eq("brain", brain).eq("approved", true).limit(500),
    supabaseAdmin.from("nexora_brain_decision_patterns" as never).select("quality").eq("brain", brain).limit(500),
    supabaseAdmin.from("nexora_brain_generalizations" as never).select("quality").eq("brain", brain).limit(500),
    supabaseAdmin.from("nexora_brain_solution_library" as never).select("quality, reuse_rate").eq("brain", brain).limit(500),
  ]);
  const avg = (arr: Array<{ quality?: number }> | null) =>
    !arr?.length ? 0 : arr.reduce((s, x) => s + Number(x.quality ?? 0), 0) / arr.length;

  const conceptRows = (concepts.data ?? []) as unknown as Array<{ quality: number; usage_count: number }>;
  const blockRows = (blocks.data ?? []) as unknown as Array<{ quality: number; usage_count: number; status: string }>;
  const solutionRows = (solutions.data ?? []) as unknown as Array<{ quality: number; reuse_rate: number }>;

  const totalUsage = conceptRows.reduce((s, x) => s + (x.usage_count ?? 0), 0)
                   + blockRows.reduce((s, x) => s + (x.usage_count ?? 0), 0);
  const totalCount = conceptRows.length + blockRows.length;

  const metrics: IndependenceMetrics = {
    concept_quality: avg(conceptRows) / 100,
    reasoning_quality: avg((reasoning.data as unknown as Array<{ quality: number }>) ?? []) / 100,
    decision_quality: avg((decisions.data as unknown as Array<{ quality: number }>) ?? []) / 100,
    abstraction_score: avg((generalizations.data as unknown as Array<{ quality: number }>) ?? []) / 100,
    reuse_rate: solutionRows.length ? solutionRows.reduce((s, x) => s + Number(x.reuse_rate ?? 0), 0) / solutionRows.length : 0,
    generalization_rate: totalCount ? Math.min(1, ((generalizations.data?.length ?? 0)) / Math.max(1, totalCount / 5)) : 0,
    composition_score: totalUsage && totalCount ? Math.min(1, totalUsage / (totalCount * 5)) : 0,
    native_problem_solving: avg(solutionRows) / 100,
    knowledge_depth: Math.min(1, totalCount / 200),
    knowledge_independence: 0,
  };
  metrics.knowledge_independence = clamp01(
    metrics.concept_quality * 0.20 +
    metrics.reasoning_quality * 0.15 +
    metrics.decision_quality * 0.10 +
    metrics.abstraction_score * 0.10 +
    metrics.reuse_rate * 0.15 +
    metrics.composition_score * 0.10 +
    metrics.native_problem_solving * 0.10 +
    metrics.knowledge_depth * 0.10,
  );
  // Round for readability
  (Object.keys(metrics) as Array<keyof IndependenceMetrics>).forEach((k) => {
    metrics[k] = Number(metrics[k].toFixed(4));
  });
  return metrics;
}

/**
 * Auto-organiza: incrementa usage_count e ajusta quality baseado em uso recente.
 * Nunca apaga nada — todo conhecimento é preservado (governança).
 */
export async function optimizeKnowledge(brain: string): Promise<{ concepts: number; blocks: number }> {
  const { data: cs } = await supabaseAdmin
    .from("nexora_brain_concepts" as never)
    .select("id, usage_count, quality")
    .eq("brain", brain)
    .limit(200);
  const concepts = (cs ?? []) as unknown as Array<{ id: string; usage_count: number; quality: number }>;
  let updatedC = 0;
  for (const c of concepts) {
    const q = clamp100((c.quality ?? 0) + Math.log1p(c.usage_count ?? 0) * 2);
    if (q !== c.quality) {
      await supabaseAdmin.from("nexora_brain_concepts" as never).update({ quality: q } as never).eq("id", c.id);
      updatedC++;
    }
  }
  const { data: bs } = await supabaseAdmin
    .from("nexora_brain_knowledge_blocks" as never)
    .select("id, usage_count, quality")
    .eq("brain", brain)
    .limit(200);
  const blocks = (bs ?? []) as unknown as Array<{ id: string; usage_count: number; quality: number }>;
  let updatedB = 0;
  for (const b of blocks) {
    const q = clamp100((b.quality ?? 0) + Math.log1p(b.usage_count ?? 0) * 2);
    if (q !== b.quality) {
      await supabaseAdmin.from("nexora_brain_knowledge_blocks" as never).update({ quality: q } as never).eq("id", b.id);
      updatedB++;
    }
  }
  return { concepts: updatedC, blocks: updatedB };
}

/**
 * Propõe promoção de conhecimento (status → validated). NUNCA aplica em produção.
 * Segue o fluxo Reasoning → Validation → Curator → Freedom Controller → Promotion → Audit.
 */
export async function promoteKnowledge(brain: string, minQuality = 75): Promise<{ concepts: number; blocks: number; solutions: number }> {
  const [c, b, s] = await Promise.all([
    supabaseAdmin.from("nexora_brain_concepts" as never)
      .update({ status: "validated" } as never)
      .eq("brain", brain).eq("status", "proposed").gte("quality", minQuality).select("id"),
    supabaseAdmin.from("nexora_brain_knowledge_blocks" as never)
      .update({ status: "validated" } as never)
      .eq("brain", brain).eq("status", "proposed").gte("quality", minQuality).select("id"),
    supabaseAdmin.from("nexora_brain_solution_library" as never)
      .update({ status: "validated" } as never)
      .eq("brain", brain).eq("status", "proposed").gte("quality", minQuality).select("id"),
  ]);
  return {
    concepts: c.data?.length ?? 0,
    blocks: b.data?.length ?? 0,
    solutions: s.data?.length ?? 0,
  };
}

export const BrainKnowledgeEngine = {
  discoverConcept,
  linkConcepts,
  generalizeKnowledge,
  extractKnowledgeBlock,
  recordProblem,
  recordSolution,
  findSimilarProblems,
  suggestSolutions,
  composeKnowledge,
  saveReasoning,
  saveDecisionPattern,
  evaluateKnowledge,
  optimizeKnowledge,
  promoteKnowledge,
};
