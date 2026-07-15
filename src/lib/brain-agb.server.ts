/**
 * FASE 9 — ARTIFICIAL GENERAL BRAIN (AGB)
 *
 * Orquestra 12 sub-motores sobre tabelas já existentes (fases 6/7/8).
 * Zero tabelas novas. Tudo fire-and-forget e never-throw.
 *
 * Reuso:
 *  - nexora_brain_discoveries        → Scientific Discovery / Cognitive Research
 *  - nexora_brain_refactors          → Autonomous Architecture
 *  - nexora_brain_hypotheses         → Algorithm Generator (propostas)
 *  - nexora_brain_evolution_candidates → Mutation Engine
 *  - nexora_brain_debates            → Collective Intelligence
 *  - nexora_brain_reputation/metrics → Brain Economy
 *  - nexora_brain_cross_learning     → Universal Knowledge
 *  - nexora_brain_registry/capabilities/reputation → Civilization
 *  - nexora_brain_self_programming   → Self Programming 2.0
 *  - nexora_brain_independence_score / metrics → Enterprise Observatory
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;
async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Admin;
}
function safe<T>(p: Promise<T>, fb: T): Promise<T> { return p.catch(() => fb); }

/* 1. Scientific Discovery ------------------------------------------------ */
export async function scientificDiscovery(brainName: string): Promise<{ proposed: number }> {
  try {
    const db = await admin();
    const { data } = await db.from("nexora_brain_execution_memory")
      .select("task_ref, quality, duration_ms").eq("brain_name", brainName).limit(500);
    const rows = (data ?? []) as Array<{ task_ref: string; quality: number; duration_ms: number }>;
    if (rows.length < 20) return { proposed: 0 };
    // agrupa por task_ref e propõe descoberta se quality<0.6 ou duration>2000
    const byTask = new Map<string, { q: number; d: number; n: number }>();
    for (const r of rows) {
      const t = r.task_ref ?? "generic";
      const cur = byTask.get(t) ?? { q: 0, d: 0, n: 0 };
      cur.q += r.quality; cur.d += r.duration_ms; cur.n++; byTask.set(t, cur);
    }
    let n = 0;
    for (const [task, a] of byTask.entries()) {
      const avgQ = a.q / a.n, avgD = a.d / a.n;
      if (a.n >= 5 && (avgQ < 0.6 || avgD > 2000)) {
        await safe(db.from("nexora_brain_discoveries").insert({
          brain_name: brainName, topic: task,
          hypothesis: `Existe forma melhor para ${task}? qualidade=${avgQ.toFixed(2)} latência=${avgD.toFixed(0)}ms`,
          evidence: { avgQ, avgD, samples: a.n }, status: "proposed",
        }), null);
        n++;
      }
    }
    return { proposed: n };
  } catch { return { proposed: 0 }; }
}

/* 2. Autonomous Architecture -------------------------------------------- */
export async function autonomousArchitecture(): Promise<{ signals: number }> {
  try {
    const db = await admin();
    // detecta cérebros redundantes (mesmo domínio, baixa reputação)
    const { data: regs } = await db.from("nexora_brain_registry").select("name, domain");
    const list = (regs ?? []) as Array<{ name: string; domain: string }>;
    const byDomain = new Map<string, string[]>();
    for (const r of list) {
      const arr = byDomain.get(r.domain ?? "generic") ?? [];
      arr.push(r.name); byDomain.set(r.domain ?? "generic", arr);
    }
    let n = 0;
    for (const [domain, brains] of byDomain.entries()) {
      if (brains.length > 1) {
        await safe(db.from("nexora_brain_refactors").insert({
          scope: "architecture", target: domain,
          proposal: `Domínio '${domain}' possui ${brains.length} cérebros: ${brains.join(", ")}. Avaliar fusão.`,
          status: "proposed",
        }), null);
        n++;
      }
    }
    return { signals: n };
  } catch { return { signals: 0 }; }
}

/* 3. Cognitive Research -------------------------------------------------- */
export async function cognitiveResearch(brainName: string): Promise<void> {
  const questions = [
    "Como eu faria isso melhor?",
    "Existe outra estratégia?",
    "Existe outra arquitetura?",
    "Existe outra sequência?",
    "Existe outro algoritmo?",
  ];
  try {
    const db = await admin();
    for (const q of questions) {
      await safe(db.from("nexora_brain_discoveries").insert({
        brain_name: brainName, topic: "self_research",
        hypothesis: q, evidence: {}, status: "open",
      }), null);
    }
  } catch { /* noop */ }
}

/* 4. Algorithm Generator ------------------------------------------------- */
export async function proposeAlgorithm(input: {
  brainName: string; name: string; body: string; kind?: string;
}): Promise<void> {
  try {
    const db = await admin();
    await safe(db.from("nexora_brain_hypotheses").insert({
      brain_name: input.brainName, title: input.name,
      description: input.body.slice(0, 4000),
      kind: input.kind ?? "algorithm", status: "proposed", confidence: 0.5,
    }), null);
  } catch { /* noop */ }
}

/* 5. Brain Genetics ------------------------------------------------------ */
const DNA_KINDS = [
  "reasoning","planning","architecture","learning","optimization",
  "creativity","security","performance","validation","communication",
] as const;
export async function brainGenetics(brainName: string): Promise<Record<string, number>> {
  try {
    const db = await admin();
    const { data: m } = await db.from("nexora_brain_metrics")
      .select("*").eq("brain_name", brainName).maybeSingle();
    const met = (m ?? {}) as Record<string, number | undefined>;
    const dna: Record<string, number> = {};
    for (const k of DNA_KINDS) {
      dna[k] = Number(met[`${k}_score`] ?? met.total_score ?? 0.5);
    }
    await safe(db.from("nexora_brain_registry").update({ dna }).eq("name", brainName), null);
    return dna;
  } catch { return {}; }
}

/* 6. Mutation Engine ----------------------------------------------------- */
export async function mutateStrategy(brainName: string, strategy: { name: string; body: string; gain: number }): Promise<void> {
  if (strategy.gain < 0.1) return;
  try {
    const db = await admin();
    await safe(db.from("nexora_brain_evolution_candidates").insert({
      brain_name: brainName, kind: "mutation", proposal: strategy.name,
      description: strategy.body.slice(0, 4000), expected_gain: strategy.gain,
      status: "simulate",
    }), null);
  } catch { /* noop */ }
}

/* 7. Collective Intelligence -------------------------------------------- */
export async function collectiveDebate(topic: string, brains: string[], positions: Record<string, string>): Promise<{ winner: string | null }> {
  try {
    const db = await admin();
    await safe(db.from("nexora_brain_debates").insert({
      topic, participants: brains, positions, status: "open",
    }), null);
    // consenso simples: cérebro com maior reputação vence
    const { data } = await db.from("nexora_brain_reputation")
      .select("brain_name, score").in("brain_name", brains).order("score", { ascending: false }).limit(1);
    const w = ((data ?? []) as Array<{ brain_name: string }>)[0];
    return { winner: w?.brain_name ?? null };
  } catch { return { winner: null }; }
}

/* 8. Brain Economy ------------------------------------------------------- */
export interface BrainEconomy { brainName: string; roi: number; keep: boolean }
export async function brainEconomy(brainName: string): Promise<BrainEconomy> {
  try {
    const db = await admin();
    const { data: m } = await db.from("nexora_brain_metrics")
      .select("total_score, cost_score, accuracy, speed").eq("brain_name", brainName).maybeSingle();
    const met = (m ?? { total_score: 0, cost_score: 0 }) as { total_score: number; cost_score: number };
    const roi = (met.total_score ?? 0) - (1 - (met.cost_score ?? 0)) * 0.5;
    const keep = roi > 0.2;
    await safe(db.from("nexora_brain_registry")
      .update({ economy: { roi, keep, at: new Date().toISOString() } })
      .eq("name", brainName), null);
    return { brainName, roi, keep };
  } catch { return { brainName, roi: 0, keep: true }; }
}

/* 9. Universal Knowledge ------------------------------------------------- */
export async function universalKnowledge(sourceBrain: string, insight: string, targetDomains: string[]): Promise<void> {
  try {
    const db = await admin();
    await safe(db.from("nexora_brain_cross_learning").insert({
      source_brain: sourceBrain, target_brains: targetDomains,
      topic: "universal", insight: insight.slice(0, 4000), strength: 0.8,
    }), null);
  } catch { /* noop */ }
}

/* 10. Brain Civilization ------------------------------------------------- */
export interface CivilizationSnapshot {
  totalBrains: number; active: number; avgReputation: number; topBrain: string | null;
}
export async function civilizationSnapshot(): Promise<CivilizationSnapshot> {
  try {
    const db = await admin();
    const [{ data: regs }, { data: reps }] = await Promise.all([
      db.from("nexora_brain_registry").select("name, status"),
      db.from("nexora_brain_reputation").select("brain_name, score").order("score", { ascending: false }),
    ]);
    const r = (regs ?? []) as Array<{ name: string; status?: string }>;
    const p = (reps ?? []) as Array<{ brain_name: string; score: number }>;
    const avg = p.length ? p.reduce((s, x) => s + Number(x.score ?? 0), 0) / p.length : 0;
    return {
      totalBrains: r.length,
      active: r.filter((x) => x.status !== "archived").length,
      avgReputation: avg,
      topBrain: p[0]?.brain_name ?? null,
    };
  } catch { return { totalBrains: 0, active: 0, avgReputation: 0, topBrain: null }; }
}

/* 11. Self Programming 2.0 ---------------------------------------------- */
export async function selfProgram(input: {
  brainName: string; kind: "component" | "template" | "prompt" | "rule" | "strategy" | "flow";
  name: string; body: string;
}): Promise<void> {
  try {
    const db = await admin();
    await safe(db.from("nexora_brain_self_programming").insert({
      brain_name: input.brainName, kind: input.kind, name: input.name,
      body: input.body.slice(0, 8000), status: "proposed", requires_human: false,
    }), null);
  } catch { /* noop */ }
}

/* 12. Enterprise Observatory -------------------------------------------- */
export interface AGBObservatory {
  independence: number;
  brains: number;
  discoveries: number;
  refactors: number;
  algorithms: number;
  mutations: number;
  debates: number;
  selfPrograms: number;
  crossLearning: number;
  gatewayCallsLast7d: number;
  nativeCallsLast7d: number;
  civilization: CivilizationSnapshot;
}
export async function agbObservatory(): Promise<AGBObservatory> {
  try {
    const db = await admin();
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const count = async (table: string, filter?: (q: Admin) => Admin) => {
      let q = db.from(table).select("id", { count: "exact", head: true });
      if (filter) q = filter(q);
      const { count: c } = await q;
      return Number(c ?? 0);
    };
    const [disc, refac, algo, mut, deb, sp, xl, gw, nat, civ, ind] = await Promise.all([
      count("nexora_brain_discoveries"),
      count("nexora_brain_refactors"),
      count("nexora_brain_hypotheses"),
      count("nexora_brain_evolution_candidates"),
      count("nexora_brain_debates"),
      count("nexora_brain_self_programming"),
      count("nexora_brain_cross_learning"),
      count("nexora_brain_execution_memory", (q) => q.eq("used_gateway", true).gte("created_at", since)),
      count("nexora_brain_execution_memory", (q) => q.eq("used_gateway", false).gte("created_at", since)),
      civilizationSnapshot(),
      db.from("nexora_brain_independence_score").select("score").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const total = gw + nat;
    const indScore = total > 0 ? nat / total : ((ind as { data?: { score?: number } } | null)?.data?.score ?? 0);
    return {
      independence: indScore,
      brains: (civ as CivilizationSnapshot).totalBrains,
      discoveries: disc, refactors: refac, algorithms: algo, mutations: mut,
      debates: deb, selfPrograms: sp, crossLearning: xl,
      gatewayCallsLast7d: gw, nativeCallsLast7d: nat,
      civilization: civ as CivilizationSnapshot,
    };
  } catch {
    return {
      independence: 0, brains: 0, discoveries: 0, refactors: 0, algorithms: 0,
      mutations: 0, debates: 0, selfPrograms: 0, crossLearning: 0,
      gatewayCallsLast7d: 0, nativeCallsLast7d: 0,
      civilization: { totalBrains: 0, active: 0, avgReputation: 0, topBrain: null },
    };
  }
}

/* Master Tick — chamado por cron ou pelo self-growth ------------------- */
export async function agbTick(brainName: string): Promise<void> {
  await scientificDiscovery(brainName);
  await cognitiveResearch(brainName);
  await brainGenetics(brainName);
  await brainEconomy(brainName);
}

export const artificialGeneralBrain = {
  scientificDiscovery, autonomousArchitecture, cognitiveResearch,
  proposeAlgorithm, brainGenetics, mutateStrategy,
  collectiveDebate, brainEconomy, universalKnowledge,
  civilizationSnapshot, selfProgram, agbObservatory, agbTick,
};
