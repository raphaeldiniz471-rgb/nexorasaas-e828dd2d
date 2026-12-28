/**
 * NEXORA 6.4 — BRAIN FREEDOM & SELF-EVOLUTION ENGINE
 *
 * Governança auditável de autonomia dos cérebros. Cada cérebro possui:
 *  - capabilities (confidence, quality, experience, specialization, independence)
 *  - skill tree (unlocked/level/xp)
 *  - reputation (trust, quality, autonomy, stability, innovation)
 *  - goals (metas ativas)
 *  - meta-learning + self-critique + cross-learning
 *
 * Cada evolução passa por: Reasoning → Hypothesis → Simulation → Validation
 *                        → Curator → Freedom Controller → Promotion.
 * Nada é promovido a produção sem `approved=true` no audit.
 *
 * Compatível com 6.0/6.1/6.2/6.3. Não altera Quality Gate, Learning,
 * Memory, Evolution, CRUDs, Auth, Billing, APIs públicas.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type FreedomLevel =
  | "LOCKED"
  | "RESTRICTED"
  | "SUPERVISED"
  | "TRUSTED"
  | "AUTONOMOUS"
  | "SELF_EVOLVING";

export const FREEDOM_ORDER: FreedomLevel[] = [
  "LOCKED",
  "RESTRICTED",
  "SUPERVISED",
  "TRUSTED",
  "AUTONOMOUS",
  "SELF_EVOLVING",
];

export const FREEDOM_THRESHOLDS: Record<FreedomLevel, { trust: number; autonomy: number; stability: number }> = {
  LOCKED:        { trust: 0.00, autonomy: 0.00, stability: 0.00 },
  RESTRICTED:    { trust: 0.35, autonomy: 0.15, stability: 0.30 },
  SUPERVISED:    { trust: 0.55, autonomy: 0.35, stability: 0.50 },
  TRUSTED:       { trust: 0.70, autonomy: 0.55, stability: 0.65 },
  AUTONOMOUS:    { trust: 0.82, autonomy: 0.72, stability: 0.75 },
  SELF_EVOLVING: { trust: 0.90, autonomy: 0.85, stability: 0.85 },
};

export type FreedomAction =
  | "propose_component" | "promote_component"
  | "merge_components" | "archive_component"
  | "create_pattern" | "create_template"
  | "create_heuristic" | "self_refactor"
  | "cross_learn" | "self_evolve";

export const ACTION_MIN_LEVEL: Record<FreedomAction, FreedomLevel> = {
  propose_component: "RESTRICTED",
  promote_component: "TRUSTED",
  merge_components: "SUPERVISED",
  archive_component: "TRUSTED",
  create_pattern: "SUPERVISED",
  create_template: "TRUSTED",
  create_heuristic: "TRUSTED",
  self_refactor: "AUTONOMOUS",
  cross_learn: "SUPERVISED",
  self_evolve: "SELF_EVOLVING",
};

function gte(a: FreedomLevel, b: FreedomLevel): boolean {
  return FREEDOM_ORDER.indexOf(a) >= FREEDOM_ORDER.indexOf(b);
}

// ------------------------------------------------------------------
// Reputation + Freedom Controller
// ------------------------------------------------------------------
export interface Reputation {
  trust: number; quality: number; experience: number;
  innovation: number; collaboration: number; stability: number;
  autonomy: number; independence: number; level: FreedomLevel;
}

async function loadReputation(brainName: string): Promise<Reputation> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_reputation" as never)
    .select("*")
    .eq("brain_name", brainName)
    .maybeSingle();
  const r = (data ?? {}) as Record<string, number | string | undefined>;
  return {
    trust: Number(r.trust_score ?? 0.5),
    quality: Number(r.quality_score ?? 0.5),
    experience: Number(r.experience_score ?? 0),
    innovation: Number(r.innovation_score ?? 0),
    collaboration: Number(r.collaboration_score ?? 0),
    stability: Number(r.stability_score ?? 0.5),
    autonomy: Number(r.autonomy_score ?? 0),
    independence: Number(r.independence_score ?? 0),
    level: ((r.freedom_level as FreedomLevel) ?? "LOCKED"),
  };
}

function computeLevel(rep: Reputation): FreedomLevel {
  let out: FreedomLevel = "LOCKED";
  for (const lvl of FREEDOM_ORDER) {
    const t = FREEDOM_THRESHOLDS[lvl];
    if (rep.trust >= t.trust && rep.autonomy >= t.autonomy && rep.stability >= t.stability) out = lvl;
  }
  return out;
}

export async function updateReputation(input: {
  brainName: string;
  quality: number;
  success: boolean;
  wasNative?: boolean;
  independenceScore?: number;
  innovation?: boolean;
  collaboration?: boolean;
}): Promise<Reputation> {
  const prev = await loadReputation(input.brainName);
  const exp = prev.experience + 1;
  const mix = (curr: number, sample: number) => (curr * (exp - 1) + sample) / exp;
  const success = input.success ? 1 : 0;
  const trust = mix(prev.trust, 0.5 + 0.5 * (input.success ? input.quality : -input.quality));
  const quality = mix(prev.quality, input.quality);
  const stability = mix(prev.stability, success);
  const autonomy = mix(prev.autonomy, input.wasNative ? Math.max(0.5, input.quality) : 0.2);
  const independence = input.independenceScore ?? mix(prev.independence, input.wasNative ? 1 : 0);
  const innovation = mix(prev.innovation, input.innovation ? 1 : 0);
  const collaboration = mix(prev.collaboration, input.collaboration ? 1 : 0);
  const next: Reputation = {
    trust: Math.max(0, Math.min(1, trust)),
    quality: Math.max(0, Math.min(1, quality)),
    experience: exp,
    innovation, collaboration,
    stability: Math.max(0, Math.min(1, stability)),
    autonomy: Math.max(0, Math.min(1, autonomy)),
    independence: Math.max(0, Math.min(1, independence)),
    level: prev.level,
  };
  next.level = computeLevel(next);

  await supabaseAdmin.from("nexora_brain_reputation" as never).upsert(
    {
      brain_name: input.brainName,
      trust_score: next.trust,
      quality_score: next.quality,
      experience_score: next.experience,
      innovation_score: next.innovation,
      collaboration_score: next.collaboration,
      stability_score: next.stability,
      autonomy_score: next.autonomy,
      independence_score: next.independence,
      freedom_level: next.level,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "brain_name" } as never,
  );

  if (next.level !== prev.level) {
    await audit({
      brainName: input.brainName,
      level: next.level,
      action: "self_evolve",
      reason: `Freedom transition ${prev.level} → ${next.level}`,
      confidence: next.trust,
      impact: next.quality,
      risk: 1 - next.stability,
      approved: true,
    });
  }
  return next;
}

// ------------------------------------------------------------------
// Freedom check + audit
// ------------------------------------------------------------------
export async function canPerform(brainName: string, action: FreedomAction): Promise<{ allowed: boolean; level: FreedomLevel; required: FreedomLevel }> {
  const rep = await loadReputation(brainName);
  const required = ACTION_MIN_LEVEL[action];
  return { allowed: gte(rep.level, required), level: rep.level, required };
}

export async function audit(input: {
  brainName: string;
  version?: string;
  level: FreedomLevel;
  action: FreedomAction;
  reason?: string;
  confidence?: number;
  impact?: number;
  risk?: number;
  rollback?: Record<string, unknown>;
  approved: boolean;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await supabaseAdmin.from("nexora_brain_freedom_audit" as never).insert({
      brain_name: input.brainName,
      version: input.version ?? null,
      freedom_level: input.level,
      action: input.action,
      reason: input.reason ?? null,
      confidence: input.confidence ?? null,
      impact: input.impact ?? null,
      risk: input.risk ?? null,
      rollback: (input.rollback ?? null) as never,
      approved: input.approved,
      metadata: (input.metadata ?? {}) as never,
    } as never);
  } catch (err) {
    console.warn("[brain-freedom] audit failed", err);
  }
}

// ------------------------------------------------------------------
// Capabilities + Auto specialization
// ------------------------------------------------------------------
export async function updateCapability(input: {
  brainName: string;
  capability: string;
  quality: number;
  success: boolean;
}): Promise<void> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_capabilities" as never)
    .select("*")
    .eq("brain_name", input.brainName)
    .eq("capability", input.capability)
    .maybeSingle();
  const c = (data ?? null) as null | {
    confidence: number; quality: number; experience: number;
    success_rate: number; specialization: number; independence: number; freedom_level: string;
  };
  const exp = (c?.experience ?? 0) + 1;
  const mix = (curr: number, s: number) => (curr * (exp - 1) + s) / exp;
  const successRate = mix(c?.success_rate ?? 0, input.success ? 1 : 0);
  const quality = mix(c?.quality ?? 0, input.quality);
  const confidence = Math.min(1, quality * successRate);
  const specialization = Math.min(1, (c?.specialization ?? 0) + (input.success && input.quality >= 0.8 ? 0.02 : 0));
  const independence = mix(c?.independence ?? 0, input.success && input.quality >= 0.7 ? 1 : 0);
  const rep = await loadReputation(input.brainName);

  await supabaseAdmin.from("nexora_brain_capabilities" as never).upsert(
    {
      brain_name: input.brainName,
      capability: input.capability,
      confidence, quality,
      experience: exp,
      success_rate: successRate,
      specialization,
      independence,
      freedom_level: rep.level,
      active: true,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "brain_name,capability" } as never,
  );

  // Auto specialization: se domina uma capacidade base, desbloqueia a próxima na skill tree.
  if (specialization >= 0.6 && input.success) {
    await unlockNextSkill(input.brainName, input.capability);
  }
}

// ------------------------------------------------------------------
// Skill Tree
// ------------------------------------------------------------------
async function unlockNextSkill(brainName: string, currentSkill: string): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_skill_tree" as never)
      .select("id, skill, parent_skill, unlocked, level, xp, unlocks")
      .eq("brain_name", brainName)
      .eq("skill", currentSkill)
      .maybeSingle();
    const row = data as null | { id: string; unlocks: string[]; xp: number; level: number };
    if (!row) {
      await supabaseAdmin.from("nexora_brain_skill_tree" as never).insert({
        brain_name: brainName, skill: currentSkill, unlocked: true, level: 1, xp: 10,
      } as never);
      return;
    }
    const nextXp = row.xp + 10;
    const nextLevel = row.level + (nextXp % 50 === 0 ? 1 : 0);
    await supabaseAdmin
      .from("nexora_brain_skill_tree" as never)
      .update({ xp: nextXp, level: nextLevel, unlocked: true } as never)
      .eq("id", row.id);

    for (const child of row.unlocks ?? []) {
      await supabaseAdmin.from("nexora_brain_skill_tree" as never).upsert(
        {
          brain_name: brainName,
          skill: child,
          parent_skill: currentSkill,
          unlocked: nextLevel >= 2,
          level: 0,
          xp: 0,
        } as never,
        { onConflict: "brain_name,skill" } as never,
      );
    }
  } catch (err) {
    console.warn("[brain-freedom] skill tree failed", err);
  }
}

// ------------------------------------------------------------------
// Self critique + Meta learning
// ------------------------------------------------------------------
export async function recordSelfCritique(input: {
  brainName: string;
  inferenceId?: string;
  quality: number;
  went_well?: string;
  went_wrong?: string;
  improve?: string;
  to_learn?: string;
  to_forget?: string;
}): Promise<void> {
  try {
    await supabaseAdmin.from("nexora_brain_self_critique" as never).insert({
      brain_name: input.brainName,
      inference_id: input.inferenceId ?? null,
      what_went_well: input.went_well ?? null,
      what_went_wrong: input.went_wrong ?? null,
      how_to_improve: input.improve ?? null,
      what_to_learn: input.to_learn ?? null,
      what_to_forget: input.to_forget ?? null,
      quality: input.quality,
    } as never);
  } catch (err) {
    console.warn("[brain-freedom] critique failed", err);
  }
}

export async function recordMetaLearning(input: {
  brainName: string;
  strategy: string;
  success: boolean;
  timeMs: number;
  qualityGain: number;
}): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_meta_learning" as never)
      .select("*")
      .eq("brain_name", input.brainName)
      .eq("strategy", input.strategy)
      .maybeSingle();
    const m = (data ?? {}) as { speed?: number; retention?: number; efficiency?: number; failures?: number; gains?: number; time_ms?: number };
    const gains = (m.gains ?? 0) + (input.success ? 1 : 0);
    const failures = (m.failures ?? 0) + (input.success ? 0 : 1);
    const total = gains + failures;
    const speed = input.timeMs > 0 ? Math.min(1, 2000 / input.timeMs) : (m.speed ?? 0);
    const retention = total ? gains / total : (m.retention ?? 0);
    const efficiency = retention * speed;
    await supabaseAdmin.from("nexora_brain_meta_learning" as never).upsert(
      {
        brain_name: input.brainName,
        strategy: input.strategy,
        speed, retention, efficiency,
        time_ms: input.timeMs,
        failures, gains,
        updated_at: new Date().toISOString(),
      } as never,
      { onConflict: "brain_name,strategy" } as never,
    );
  } catch (err) {
    console.warn("[brain-freedom] meta-learning failed", err);
  }
}

// ------------------------------------------------------------------
// Knowledge lifecycle
// ------------------------------------------------------------------
export type LifecycleStage =
  | "NEW" | "TESTING" | "VALIDATED" | "MATURE"
  | "LEGACY" | "DEPRECATED" | "ARCHIVED" | "OBSOLETE";

export async function transitionKnowledge(input: {
  brainName: string;
  knowledgeType: string;
  knowledgeId: string;
  stage: LifecycleStage;
  reason?: string;
}): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from("nexora_brain_knowledge_lifecycle" as never)
      .select("id, transitions, stage")
      .eq("knowledge_type", input.knowledgeType)
      .eq("knowledge_id", input.knowledgeId)
      .maybeSingle();
    const now = new Date().toISOString();
    const prev = (data as { id: string; transitions: unknown[]; stage: string } | null);
    const transitions = [...(prev?.transitions ?? []), { from: prev?.stage ?? "NEW", to: input.stage, reason: input.reason ?? null, at: now }];
    if (prev) {
      await supabaseAdmin
        .from("nexora_brain_knowledge_lifecycle" as never)
        .update({ stage: input.stage, transitions, updated_at: now } as never)
        .eq("id", prev.id);
    } else {
      await supabaseAdmin.from("nexora_brain_knowledge_lifecycle" as never).insert({
        brain_name: input.brainName,
        knowledge_type: input.knowledgeType,
        knowledge_id: input.knowledgeId,
        stage: input.stage,
        transitions,
      } as never);
    }
  } catch (err) {
    console.warn("[brain-freedom] lifecycle failed", err);
  }
}

// ------------------------------------------------------------------
// Cross-brain learning
// ------------------------------------------------------------------
export async function shareKnowledge(input: {
  sourceBrain: string;
  targetBrain: string;
  knowledgeType: string;
  knowledgeId?: string;
  transferScore: number;
  credits?: Record<string, number>;
}): Promise<{ ok: boolean; reason?: string }> {
  const chk = await canPerform(input.sourceBrain, "cross_learn");
  if (!chk.allowed) return { ok: false, reason: `source not allowed (needs ${chk.required}, has ${chk.level})` };
  try {
    await supabaseAdmin.from("nexora_brain_cross_learning" as never).insert({
      source_brain: input.sourceBrain,
      target_brain: input.targetBrain,
      knowledge_type: input.knowledgeType,
      knowledge_id: input.knowledgeId ?? null,
      transfer_score: input.transferScore,
      credits: (input.credits ?? {}) as never,
      status: input.transferScore >= 0.7 ? "accepted" : "proposed",
    } as never);
    return { ok: true };
  } catch (err) {
    console.warn("[brain-freedom] share failed", err);
    return { ok: false, reason: "insert failed" };
  }
}

// ------------------------------------------------------------------
// Goals + Independence dashboard
// ------------------------------------------------------------------
export async function upsertGoal(input: {
  brainName: string;
  goal: string;
  metric: string;
  target: number;
  current?: number;
  priority?: number;
}): Promise<void> {
  try {
    await supabaseAdmin.from("nexora_brain_goals" as never).insert({
      brain_name: input.brainName,
      goal: input.goal,
      metric: input.metric,
      target: input.target,
      current: input.current ?? 0,
      priority: input.priority ?? 5,
      status: "active",
    } as never);
  } catch (err) {
    console.warn("[brain-freedom] goal failed", err);
  }
}

export async function independenceOverview(brainName?: string) {
  const q = supabaseAdmin
    .from("nexora_brain_independence" as never)
    .select("*")
    .order("independence_score", { ascending: false });
  const { data } = brainName ? await q.eq("brain_name", brainName).limit(1) : await q.limit(50);
  return data ?? [];
}

// ------------------------------------------------------------------
// Public façade
// ------------------------------------------------------------------
export const brainFreedom = {
  FREEDOM_ORDER, FREEDOM_THRESHOLDS, ACTION_MIN_LEVEL,
  canPerform, audit,
  updateReputation, updateCapability,
  recordSelfCritique, recordMetaLearning,
  transitionKnowledge, shareKnowledge,
  upsertGoal, independenceOverview,
};
