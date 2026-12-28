/**
 * NEXORA 6.5 — FULL COGNITIVE ARCHITECTURE
 *
 * Brain Core: coordena, nunca executa. Distribui tarefas entre especialistas,
 * roda debate interno, mede consenso, propõe novos especialistas.
 *
 * Comunicação: mensagens estruturadas entre cérebros (request/lend/teach/review).
 * Pensamento distribuído: subtasks por especialidade → merge no Response.
 * Memória hierárquica: temp → operational → long_term → permanent → shared → global.
 * Auto-descoberta: co-ocorrência de componentes vira proposta de novo padrão.
 * Evolução individual: age/experience/level/precision/reliability por cérebro.
 *
 * Compatível com 6.0–6.4 (usa Freedom Controller para gate de promoção).
 * Não altera Auth/Billing/CRUDs/APIs/Quality Gate/Learning/Memory/Evolution.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { canPerform, audit, updateReputation } from "@/lib/brain-freedom.server";

// ---------- Types ----------
export type MessageIntent =
  | "request_knowledge" | "lend_knowledge" | "teach" | "review"
  | "validate" | "help" | "specialize" | "improve"
  | "transfer_component" | "transfer_pattern" | "transfer_template"
  | "transfer_heuristic" | "transfer_rule";

export type MemoryTier =
  | "temp" | "operational" | "long_term"
  | "permanent" | "shared" | "global";

export interface Subtask { id: string; specialty: string; task: string; assignee?: string; output?: string; quality?: number }

// ---------- Communication ----------
export async function sendMessage(input: {
  from: string; to: string; intent: MessageIntent;
  payload?: Record<string, unknown>; correlationId?: string;
}): Promise<string> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_messages" as never)
    .insert({
      from_brain: input.from,
      to_brain: input.to,
      intent: input.intent,
      payload: (input.payload ?? {}) as never,
      correlation_id: input.correlationId ?? null,
    } as never)
    .select("id")
    .single();
  return (data as { id: string } | null)?.id ?? "";
}

export async function respond(messageId: string, response: Record<string, unknown>): Promise<void> {
  await supabaseAdmin
    .from("nexora_brain_messages" as never)
    .update({ status: "answered", response: response as never, responded_at: new Date().toISOString() } as never)
    .eq("id", messageId);
}

// ---------- Brain Core coordinator ----------
const SPECIALTY_MAP: Array<{ kw: RegExp; specialty: string }> = [
  { kw: /\b(arquitetura|architecture)\b/i, specialty: "architecture" },
  { kw: /\b(ux|ui|design|layout)\b/i, specialty: "ux" },
  { kw: /\b(banco|database|sql|schema)\b/i, specialty: "database" },
  { kw: /\b(backend|api|server)\b/i, specialty: "backend" },
  { kw: /\b(frontend|react|component)\b/i, specialty: "frontend" },
  { kw: /\b(marca|brand|branding)\b/i, specialty: "branding" },
  { kw: /\b(marketing|ads|campanha)\b/i, specialty: "marketing" },
  { kw: /\b(copy|texto|escrita)\b/i, specialty: "copywriting" },
  { kw: /\b(seo|busca|search)\b/i, specialty: "seo" },
  { kw: /\b(valida|test|qa)\b/i, specialty: "validation" },
];

function decomposeTask(task: string): Subtask[] {
  const hits = new Set<string>();
  for (const { kw, specialty } of SPECIALTY_MAP) if (kw.test(task)) hits.add(specialty);
  if (!hits.size) hits.add("reasoning");
  return Array.from(hits).map((s, i) => ({
    id: `${Date.now()}_${i}`,
    specialty: s,
    task: `[${s}] ${task}`,
  }));
}

/** Cria um plano distribuído. Não executa — apenas coordena. */
export async function planTask(input: { task: string }): Promise<{ planId: string; subtasks: Subtask[] }> {
  const subtasks = decomposeTask(input.task);
  const assignments: Record<string, string> = {};
  for (const st of subtasks) assignments[st.id] = st.specialty;
  const { data } = await supabaseAdmin
    .from("nexora_brain_plans" as never)
    .insert({
      task: input.task,
      coordinator: "brain-core",
      subtasks: subtasks as never,
      assignments: assignments as never,
      status: "planning",
    } as never)
    .select("id")
    .single();
  return { planId: (data as { id: string } | null)?.id ?? "", subtasks };
}

/** Recebe outputs dos especialistas, calcula consenso e persiste. */
export async function reachConsensus(input: {
  planId: string;
  contributions: Array<{ brain: string; output: string; quality: number; argument?: string; counter?: string }>;
  topic?: string;
}): Promise<{ consensusScore: number; winner: string; finalOutput: string }> {
  const total = input.contributions.reduce((a, c) => a + Math.max(0, c.quality), 0);
  const winner = [...input.contributions].sort((a, b) => b.quality - a.quality)[0];
  const consensusScore = total ? winner.quality / (total / input.contributions.length) : 0;
  const finalOutput = input.contributions.map((c) => c.output).filter(Boolean).join("\n\n---\n\n");

  await supabaseAdmin.from("nexora_brain_debates" as never).insert({
    plan_id: input.planId,
    topic: input.topic ?? "consensus",
    arguments: input.contributions.map((c) => ({ brain: c.brain, arg: c.argument ?? "", quality: c.quality })) as never,
    counter_arguments: input.contributions.map((c) => ({ brain: c.brain, counter: c.counter ?? "" })) as never,
    consensus: { score: consensusScore, winner: winner.brain } as never,
    winner_brain: winner.brain,
    quality: winner.quality,
  } as never);

  await supabaseAdmin
    .from("nexora_brain_plans" as never)
    .update({
      status: "consolidated",
      consensus_score: consensusScore,
      final_output: finalOutput,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", input.planId);

  // Cada participante evolui reputação.
  for (const c of input.contributions) {
    await updateReputation({
      brainName: c.brain,
      quality: c.quality,
      success: c.quality >= 0.6,
      wasNative: true,
      collaboration: true,
    });
  }
  return { consensusScore, winner: winner.brain, finalOutput };
}

// ---------- Hierarchical Memory ----------
export async function remember(input: {
  brainName: string;
  tier: MemoryTier;
  key: string;
  content: Record<string, unknown>;
  importance?: number;
  ttlSec?: number;
}): Promise<void> {
  const expiresAt = input.ttlSec ? new Date(Date.now() + input.ttlSec * 1000).toISOString() : null;
  await supabaseAdmin.from("nexora_brain_hierarchical_memory" as never).upsert(
    {
      brain_name: input.brainName,
      tier: input.tier,
      key: input.key,
      content: input.content as never,
      importance: input.importance ?? 0.5,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "brain_name,tier,key" } as never,
  );
}

export async function recall(input: { brainName: string; tier?: MemoryTier; limit?: number }) {
  let q = supabaseAdmin
    .from("nexora_brain_hierarchical_memory" as never)
    .select("*")
    .eq("brain_name", input.brainName)
    .order("importance", { ascending: false })
    .limit(input.limit ?? 20);
  if (input.tier) q = q.eq("tier", input.tier);
  const { data } = await q;
  return data ?? [];
}

/** Promove memória entre tiers conforme uso: temp → operational → long_term → permanent. */
export async function promoteMemory(id: string, nextTier: MemoryTier): Promise<void> {
  await supabaseAdmin
    .from("nexora_brain_hierarchical_memory" as never)
    .update({ tier: nextTier, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
}

// ---------- Auto-discovery ----------
export async function observeCoOccurrence(input: {
  brainName: string;
  discoveryType: "component_cluster" | "pattern_seed" | "template_seed" | "heuristic" | "rule_seed" | "flow";
  signature: string;
  content: Record<string, unknown>;
}): Promise<void> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_discoveries" as never)
    .select("id, co_occurrence, confidence")
    .eq("brain_name", input.brainName)
    .eq("discovery_type", input.discoveryType)
    .eq("signature", input.signature)
    .maybeSingle();
  const row = data as { id: string; co_occurrence: number; confidence: number } | null;
  if (row) {
    const co = row.co_occurrence + 1;
    const conf = Math.min(1, row.confidence + 0.05);
    await supabaseAdmin
      .from("nexora_brain_discoveries" as never)
      .update({ co_occurrence: co, confidence: conf, status: conf >= 0.7 ? "ready" : "proposed" } as never)
      .eq("id", row.id);
  } else {
    await supabaseAdmin.from("nexora_brain_discoveries" as never).insert({
      brain_name: input.brainName,
      discovery_type: input.discoveryType,
      signature: input.signature,
      content: input.content as never,
      confidence: 0.2,
    } as never);
  }
}

// ---------- Specialist proposal ----------
export async function proposeSpecialist(input: {
  parentBrain: string;
  domain: string;
  loadScore: number;
  evidence: Record<string, unknown>;
}): Promise<void> {
  await supabaseAdmin.from("nexora_brain_specialist_proposals" as never).insert({
    proposed_name: `${input.parentBrain}-${input.domain}`.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
    parent_brain: input.parentBrain,
    domain: input.domain,
    load_score: input.loadScore,
    evidence: input.evidence as never,
    status: "suggested",
  } as never);
  await audit({
    brainName: "brain-core",
    level: "AUTONOMOUS",
    action: "self_evolve",
    reason: `specialist proposal: ${input.parentBrain}/${input.domain}`,
    confidence: input.loadScore,
    impact: 0.5,
    risk: 0.3,
    approved: false,
    metadata: input.evidence,
  });
}

// ---------- Evolution tick ----------
export async function tickEvolution(input: {
  brainName: string;
  qualityDelta?: number;
  precisionDelta?: number;
  speedMs?: number;
  independent?: boolean;
  creative?: boolean;
}): Promise<void> {
  const { data } = await supabaseAdmin
    .from("nexora_brain_evolution" as never)
    .select("*")
    .eq("brain_name", input.brainName)
    .maybeSingle();
  const r = (data ?? {}) as Record<string, number | string | undefined>;
  const exp = Number(r.experience ?? 0) + 1;
  const level = 1 + Math.floor(exp / 50);
  const bornAt = (r.born_at as string) ?? new Date().toISOString();
  const ageDays = Math.max(0, Math.floor((Date.now() - new Date(bornAt).getTime()) / 86_400_000));
  const mix = (curr: number, s: number) => (curr * (exp - 1) + s) / exp;
  const reliability = mix(Number(r.reliability ?? 0.5), (input.qualityDelta ?? 0) > 0 ? 1 : 0.5);
  const precision = mix(Number(r.precision_score ?? 0), input.precisionDelta ?? 0);
  const speed = input.speedMs ? mix(Number(r.speed ?? 0), Math.min(1, 2000 / input.speedMs)) : Number(r.speed ?? 0);
  const creativity = mix(Number(r.creativity ?? 0), input.creative ? 1 : 0);
  const independence = mix(Number(r.independence ?? 0), input.independent ? 1 : 0);
  const contribution = Number(r.contribution ?? 0) + 1;

  await supabaseAdmin.from("nexora_brain_evolution" as never).upsert(
    {
      brain_name: input.brainName,
      age_days: ageDays,
      experience: exp,
      level,
      reliability,
      precision_score: precision,
      speed,
      creativity,
      independence,
      contribution,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "brain_name" } as never,
  );
}

// ---------- Cross-brain reuse (with freedom gate) ----------
export async function borrowKnowledge(input: {
  requester: string; provider: string;
  knowledgeType: string; knowledgeId: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const chk = await canPerform(input.provider, "cross_learn");
  if (!chk.allowed) return { ok: false, reason: `provider needs ${chk.required}, has ${chk.level}` };
  await sendMessage({
    from: input.requester,
    to: input.provider,
    intent: "request_knowledge",
    payload: { type: input.knowledgeType, id: input.knowledgeId },
  });
  await audit({
    brainName: input.provider,
    level: chk.level,
    action: "cross_learn",
    reason: `lend ${input.knowledgeType} to ${input.requester}`,
    approved: true,
    metadata: { knowledgeId: input.knowledgeId },
  });
  return { ok: true };
}

// ---------- Facade ----------
export const brainCore = {
  sendMessage, respond,
  planTask, reachConsensus,
  remember, recall, promoteMemory,
  observeCoOccurrence, proposeSpecialist,
  tickEvolution, borrowKnowledge,
};
