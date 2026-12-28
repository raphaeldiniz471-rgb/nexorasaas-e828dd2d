/**
 * NEXORA — BRAIN MEMORY (FASE 4.6)
 *
 * Memória operacional dos cérebros. Apenas influencia CONTEXTO.
 * Nunca aprova saída, nunca substitui Quality Gate, nunca altera score.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type MemoryType =
  | "successful_pattern"
  | "failure_pattern"
  | "optimization"
  | "preference"
  | "constraint";

export type MemorySource = "quality_logs" | "quality_evolution" | "manual" | "benchmark";

export interface BrainMemoryRecord {
  id: string;
  brain_name: string;
  flow: string;
  memory_type: MemoryType;
  title: string;
  description: string;
  source: MemorySource;
  confidence_score: number;
  usage_count: number;
  last_used_at: string | null;
  metadata: Record<string, unknown>;
}

export interface StoreMemoryInput {
  brainName: string;
  flow: string;
  memoryType: MemoryType;
  title: string;
  description: string;
  source: MemorySource;
  confidenceScore?: number;
  metadata?: Record<string, unknown>;
}

const MAX_DESCRIPTION = 4000;

function clamp(n: number, lo = 0, hi = 1): number {
  return Math.max(lo, Math.min(hi, n));
}

/** Persistência idempotente por (brain, flow, type, title). Fire-and-forget seguro. */
export async function storeBrainMemory(input: StoreMemoryInput): Promise<void> {
  try {
    const description = input.description.slice(0, MAX_DESCRIPTION);
    const confidence = clamp(input.confidenceScore ?? 0.6);
    const { error } = await supabaseAdmin
      .from("nexora_brain_memory" as never)
      .upsert(
        {
          brain_name: input.brainName,
          flow: input.flow,
          memory_type: input.memoryType,
          title: input.title.slice(0, 200),
          description,
          source: input.source,
          confidence_score: confidence,
          metadata: (input.metadata ?? {}) as unknown,
        } as never,
        { onConflict: "brain_name,flow,memory_type,title" } as never,
      );
    if (error) console.warn("[brain-memory] store failed", error.message);
  } catch (err) {
    console.warn("[brain-memory] store error", err);
  }
}

export interface RetrieveOptions {
  brainName: string;
  flow: string;
  niche?: string;
  minConfidence?: number;
  limit?: number;
}

/** Consulta memórias relevantes (padrões positivos, erros, restrições). */
export async function retrieveBrainMemory(opts: RetrieveOptions): Promise<BrainMemoryRecord[]> {
  try {
    const min = opts.minConfidence ?? 0.4;
    const limit = Math.min(opts.limit ?? 15, 30);
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_memory" as never)
      .select("*")
      .eq("brain_name", opts.brainName)
      .eq("flow", opts.flow)
      .gte("confidence_score", min)
      .order("confidence_score", { ascending: false })
      .limit(limit);
    if (error) {
      console.warn("[brain-memory] retrieve failed", error.message);
      return [];
    }
    let rows = (data ?? []) as unknown as BrainMemoryRecord[];
    if (opts.niche) {
      const n = opts.niche.toLowerCase();
      // R31 — isolamento estrito: só passa memória do MESMO nicho ou marcada "generic".
      // Memórias sem niche metadata NÃO são injetadas em runs com niche definido,
      // porque padrões antigos de outro nicho (ex.: veterinária) contaminariam
      // prompts subsequentes de outros segmentos.
      rows = rows.filter((r) => {
        const mn = (r.metadata?.niche as string | undefined)?.toLowerCase();
        return mn === n || mn === "generic";
      });
    }

    // Fire-and-forget: registra uso
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      supabaseAdmin
        .from("nexora_brain_memory" as never)
        .update({ last_used_at: new Date().toISOString() } as never)
        .in("id", ids)
        .then(({ error: e }) => {
          if (e) console.warn("[brain-memory] touch failed", e.message);
        });
    }
    return rows;
  } catch (err) {
    console.warn("[brain-memory] retrieve error", err);
    return [];
  }
}

export interface UpdateConfidenceInput {
  memoryId: string;
  approved: boolean;
  finalScore?: number;
  regression?: boolean;
}

/** Ajusta confiança baseado em resultado do Quality Gate. */
export async function updateMemoryConfidence(input: UpdateConfidenceInput): Promise<void> {
  try {
    const { data, error } = await supabaseAdmin
      .from("nexora_brain_memory" as never)
      .select("confidence_score, usage_count")
      .eq("id", input.memoryId)
      .maybeSingle();
    if (error || !data) return;
    const row = data as unknown as { confidence_score: number; usage_count: number };
    let delta = input.approved ? 0.05 : -0.08;
    if (input.regression) delta -= 0.1;
    if (typeof input.finalScore === "number") {
      delta += (input.finalScore - 70) / 500; // small bump
    }
    const next = clamp(row.confidence_score + delta);
    await supabaseAdmin
      .from("nexora_brain_memory" as never)
      .update({
        confidence_score: next,
        usage_count: row.usage_count + 1,
      } as never)
      .eq("id", input.memoryId);
  } catch (err) {
    console.warn("[brain-memory] updateConfidence error", err);
  }
}

/** Formata memórias como bloco de contexto textual para o gateway. */
export function formatMemoriesAsContext(memories: BrainMemoryRecord[]): string {
  if (memories.length === 0) return "";
  const groups: Record<MemoryType, string[]> = {
    successful_pattern: [],
    failure_pattern: [],
    optimization: [],
    preference: [],
    constraint: [],
  };
  for (const m of memories) groups[m.memory_type].push(`• ${m.title}: ${m.description}`);
  const parts: string[] = [];
  if (groups.constraint.length) parts.push(`RESTRIÇÕES:\n${groups.constraint.join("\n")}`);
  if (groups.failure_pattern.length) parts.push(`ERROS COMUNS A EVITAR:\n${groups.failure_pattern.join("\n")}`);
  if (groups.successful_pattern.length) parts.push(`PADRÕES DE SUCESSO:\n${groups.successful_pattern.join("\n")}`);
  if (groups.optimization.length) parts.push(`OTIMIZAÇÕES:\n${groups.optimization.join("\n")}`);
  if (groups.preference.length) parts.push(`PREFERÊNCIAS:\n${groups.preference.join("\n")}`);
  return parts.join("\n\n");
}

export const BrainMemory = {
  storeBrainMemory,
  retrieveBrainMemory,
  updateMemoryConfidence,
  formatMemoriesAsContext,
};
