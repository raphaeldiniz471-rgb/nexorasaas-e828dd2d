/**
 * FASE 8 — BRAIN SELF-GROWTH PLATFORM
 *
 * Orquestra 10 sub-motores sobre a infraestrutura cognitiva já existente
 * (fases 6/7). Zero tabelas novas: reutiliza nexora_brain_components,
 * _patterns, _templates, _knowledge_graph, _reputation, _metrics,
 * _cross_learning, _evolution, _independence, _execution_memory.
 *
 * Fluxo: Runtime → KnowledgeFactory → Trainer → Benchmark → Competition
 *       → Optimization → KnowledgeGraph → SelfCalibration → Evolução.
 *
 * Todos os métodos são fire-and-forget e never-throw.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Admin;
}

function safe<T>(p: Promise<T>, fb: T): Promise<T> {
  return p.catch(() => fb);
}

/* ---------------- 1. Knowledge Factory ---------------- */
export async function knowledgeFactoryIngest(input: {
  brainId: string;
  brainName: string;
  task: string;
  output: string;
  quality: number;
}): Promise<void> {
  if (input.quality < 0.7 || input.output.length < 40) return;
  try {
    const { extractComponent } = await import("./brain-knowledge-construction.server");
    await extractComponent({
      brainName: input.brainName,
      task: input.task,
      output: input.output,
      quality: input.quality,
    });
    // Também deriva pattern/template curtos.
    const db = await admin();
    const sig = input.task.toLowerCase().slice(0, 60);
    await safe(
      db.from("nexora_brain_patterns").upsert(
        { brain_name: input.brainName, signature: sig, output: input.output.slice(0, 2000), quality: input.quality },
        { onConflict: "brain_name,signature" },
      ),
      null,
    );
  } catch { /* noop */ }
}

/* ---------------- 2. Brain Trainer ---------------- */
export async function brainTrainerTick(brainName: string, count = 5): Promise<number> {
  try {
    const db = await admin();
    const { data } = await db
      .from("nexora_brain_execution_memory")
      .select("task_ref, decisions, quality")
      .eq("brain_id", brainName)
      .order("created_at", { ascending: false })
      .limit(20);
    const rows = (data ?? []) as Array<{ task_ref: string | null; decisions: unknown; quality: number }>;
    if (!rows.length) return 0;
    // Gera N variantes sintéticas mutando o task e reindexa como treino.
    let n = 0;
    for (let i = 0; i < Math.min(count, rows.length); i++) {
      const r = rows[i];
      await safe(
        db.from("nexora_brain_execution_memory").insert({
          brain_id: brainName,
          task_ref: `[synthetic] ${r.task_ref ?? "generic"}`,
          quality: r.quality,
          used_gateway: false,
          confidence: 0.6,
          duration_ms: 0,
          decisions: { source: "trainer", parent: r.decisions ?? null },
          improvements: [],
        }),
        null,
      );
      n++;
    }
    return n;
  } catch { return 0; }
}

/* ---------------- 3. Benchmark Engine ---------------- */
export interface BrainBenchmark {
  brainName: string;
  speed: number; accuracy: number; reuse: number; independence: number;
  cost: number; total: number;
}
export async function brainBenchmark(brainName: string): Promise<BrainBenchmark | null> {
  try {
    const db = await admin();
    const [{ data: em }, { data: ind }] = await Promise.all([
      db.from("nexora_brain_execution_memory").select("duration_ms, quality, used_gateway").eq("brain_name", brainName).limit(200),
      db.from("nexora_brain_independence").select("*").eq("brain_name", brainName).maybeSingle(),
    ]);
    const rows = (em ?? []) as Array<{ duration_ms: number; quality: number; used_gateway: boolean }>;
    if (!rows.length) return null;
    const avg = (f: (r: typeof rows[number]) => number) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
    const speed = Math.max(0, 1 - avg((r) => r.duration_ms) / 5000);
    const accuracy = avg((r) => r.quality);
    const nativeRate = 1 - avg((r) => (r.used_gateway ? 1 : 0));
    const independence = (ind as { independence_score?: number } | null)?.independence_score ?? nativeRate;
    const reuse = (ind as { reuse_rate?: number } | null)?.reuse_rate ?? 0;
    const cost = nativeRate; // proxy — mais nativo = menor custo
    const total = 0.25 * speed + 0.3 * accuracy + 0.15 * reuse + 0.2 * independence + 0.1 * cost;
    await safe(
      db.from("nexora_brain_metrics").upsert(
        { brain_name: brainName, speed, accuracy, reuse_rate: reuse, independence_score: independence, cost_score: cost, total_score: total, updated_at: new Date().toISOString() },
        { onConflict: "brain_name" },
      ),
      null,
    );
    return { brainName, speed, accuracy, reuse, independence, cost, total };
  } catch { return null; }
}

/* ---------------- 4. Competition Engine ---------------- */
export async function brainCompetition(task: string, brains: string[]): Promise<{ winner: string; score: number } | null> {
  const results = await Promise.all(brains.map(async (b) => {
    const bench = await brainBenchmark(b);
    return { brain: b, score: bench?.total ?? 0 };
  }));
  results.sort((a, z) => z.score - a.score);
  const w = results[0];
  if (!w) return null;
  try {
    const db = await admin();
    await safe(
      db.from("nexora_brain_cross_learning").insert({
        source_brain: w.brain,
        target_brains: brains.filter((b) => b !== w.brain),
        topic: task.slice(0, 120),
        insight: `Winner ${w.brain} @ ${w.score.toFixed(3)}`,
        strength: w.score,
      }),
      null,
    );
  } catch { /* noop */ }
  return { winner: w.brain, score: w.score };
}

/* ---------------- 5. Optimization Engine ---------------- */
export async function brainOptimize(brainName: string): Promise<{ deduped: number }> {
  try {
    const db = await admin();
    const { data } = await db.from("nexora_brain_components")
      .select("id, signature, quality, usage_count")
      .eq("brain_name", brainName)
      .eq("active", true)
      .limit(500);
    const rows = (data ?? []) as Array<{ id: string; signature: string; quality: number; usage_count: number }>;
    const seen = new Map<string, { id: string; score: number }>();
    let dedup = 0;
    for (const r of rows) {
      const score = (r.quality ?? 0) * Math.log(2 + (r.usage_count ?? 0));
      const cur = seen.get(r.signature);
      if (!cur) { seen.set(r.signature, { id: r.id, score }); continue; }
      const loserId = score > cur.score ? cur.id : r.id;
      if (score > cur.score) seen.set(r.signature, { id: r.id, score });
      await safe(db.from("nexora_brain_components").update({ active: false }).eq("id", loserId), null);
      dedup++;
    }
    return { deduped: dedup };
  } catch { return { deduped: 0 }; }
}

/* ---------------- 6. Universal Knowledge Graph ---------------- */
export async function knowledgeGraphLink(from: string, to: string, relation = "related", weight = 1): Promise<void> {
  try {
    const db = await admin();
    await safe(
      db.from("nexora_brain_knowledge_graph").upsert(
        { source_id: from, target_id: to, relation, weight },
        { onConflict: "source_id,target_id,relation" },
      ),
      null,
    );
  } catch { /* noop */ }
}

/* ---------------- 7. Brain DNA ---------------- */
export interface BrainDNA {
  brainName: string; specialization: string; personality: string;
  capabilities: string[]; generation: number;
}
export async function brainDNA(brainName: string): Promise<BrainDNA | null> {
  try {
    const db = await admin();
    const [{ data: reg }, { data: caps }, { data: evo }] = await Promise.all([
      db.from("nexora_brain_registry").select("*").eq("name", brainName).maybeSingle(),
      db.from("nexora_brain_capabilities").select("name").eq("brain_name", brainName).limit(50),
      db.from("nexora_brain_evolution").select("id").eq("brain_name", brainName),
    ]);
    if (!reg) return null;
    const r = reg as { domain?: string; personality?: string };
    return {
      brainName,
      specialization: r.domain ?? "generic",
      personality: r.personality ?? "balanced",
      capabilities: ((caps ?? []) as Array<{ name: string }>).map((c) => c.name),
      generation: ((evo ?? []) as unknown[]).length,
    };
  } catch { return null; }
}

/* ---------------- 8. Brain Marketplace ---------------- */
export async function brainShare(fromBrain: string, toBrain: string, componentId: string): Promise<boolean> {
  try {
    const db = await admin();
    const { data } = await db.from("nexora_brain_components").select("*").eq("id", componentId).maybeSingle();
    if (!data) return false;
    const src = data as { name: string; category: string; body: string; keywords: string[]; quality: number; signature: string };
    await safe(
      db.from("nexora_brain_components").insert({
        brain_name: toBrain, name: src.name, category: src.category, body: src.body,
        keywords: src.keywords, quality: src.quality, signature: src.signature,
        active: true, usage_count: 0, version: 1,
        description: `Shared from ${fromBrain}`,
      }),
      null,
    );
    return true;
  } catch { return false; }
}

/* ---------------- 9. Brain Academy ---------------- */
export async function brainAcademy(mentor: string, apprentice: string, topK = 5): Promise<number> {
  try {
    const db = await admin();
    const { data } = await db.from("nexora_brain_components")
      .select("id").eq("brain_name", mentor).eq("active", true)
      .order("quality", { ascending: false }).limit(topK);
    let n = 0;
    for (const c of (data ?? []) as Array<{ id: string }>) {
      if (await brainShare(mentor, apprentice, c.id)) n++;
    }
    return n;
  } catch { return 0; }
}

/* ---------------- 10. Self Calibration ---------------- */
export async function selfCalibrate(brainName: string): Promise<void> {
  try {
    const bench = await brainBenchmark(brainName);
    if (!bench) return;
    const db = await admin();
    // reputação e liberdade escalam com total_score
    await safe(
      db.from("nexora_brain_reputation").upsert(
        { brain_name: brainName, score: bench.total, confidence: bench.accuracy, updated_at: new Date().toISOString() },
        { onConflict: "brain_name" },
      ),
      null,
    );
    await safe(
      db.from("nexora_brain_autonomy").upsert(
        { brain_name: brainName, freedom_level: Math.min(1, bench.total), updated_at: new Date().toISOString() },
        { onConflict: "brain_name" },
      ),
      null,
    );
  } catch { /* noop */ }
}

/* ---------------- Master Tick ---------------- */
export async function selfGrowthTick(brainName: string): Promise<{
  trained: number; benchmark: BrainBenchmark | null; deduped: number;
}> {
  const trained = await brainTrainerTick(brainName, 3);
  const benchmark = await brainBenchmark(brainName);
  const { deduped } = await brainOptimize(brainName);
  await selfCalibrate(brainName);
  // FASE 9 — AGB tick (discovery + genetics + economy) fire-and-forget.
  try {
    const { agbTick } = await import("./brain-agb.server");
    await agbTick(brainName);
  } catch { /* noop */ }
  return { trained, benchmark, deduped };
}


export const brainSelfGrowth = {
  knowledgeFactoryIngest,
  brainTrainerTick,
  brainBenchmark,
  brainCompetition,
  brainOptimize,
  knowledgeGraphLink,
  brainDNA,
  brainShare,
  brainAcademy,
  selfCalibrate,
  selfGrowthTick,
};
