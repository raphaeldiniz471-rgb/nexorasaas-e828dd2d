/**
 * NEXORA — PROMPT REGISTRY (FASE 4.4.3)
 *
 * Registro de versões de prompts (nexora_prompt_versions).
 * - Registra novas versões (hash + score before/after).
 * - Busca versão ativa (última) por flow+brain.
 * - Compara histórico e agrega métricas por versão via nexora_quality_logs.
 *
 * NÃO altera prompts em produção. Apenas registra e consulta.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface PromptVersionRow {
  id: string;
  flow: string;
  brain: string;
  version: number;
  prompt_hash: string;
  quality_score_before: number | null;
  quality_score_after: number | null;
  meta: Record<string, unknown>;
  created_at: string;
}

async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Registra nova versão. Idempotente por hash + flow + brain. */
export async function registerPromptVersion(params: {
  flow: string;
  brain: string;
  promptText: string;
  scoreBefore?: number | null;
  scoreAfter?: number | null;
  meta?: Record<string, unknown>;
}): Promise<PromptVersionRow> {
  const hash = await sha256Hex(params.promptText);

  const { data: existing } = await supabaseAdmin
    .from("nexora_prompt_versions" as never)
    .select("*")
    .eq("flow", params.flow)
    .eq("brain", params.brain)
    .eq("prompt_hash", hash)
    .maybeSingle();
  if (existing) return existing as unknown as PromptVersionRow;

  const { data: last } = await supabaseAdmin
    .from("nexora_prompt_versions" as never)
    .select("version")
    .eq("flow", params.flow)
    .eq("brain", params.brain)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextVersion = ((last as { version?: number } | null)?.version ?? 0) + 1;

  const { data, error } = await supabaseAdmin
    .from("nexora_prompt_versions" as never)
    .insert({
      flow: params.flow,
      brain: params.brain,
      version: nextVersion,
      prompt_hash: hash,
      quality_score_before: params.scoreBefore ?? null,
      quality_score_after: params.scoreAfter ?? null,
      meta: params.meta ?? {},
    } as never)
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as PromptVersionRow;
}

/** Retorna a versão ativa (mais recente) de um prompt. */
export async function getActivePromptVersion(flow: string, brain: string): Promise<PromptVersionRow | null> {
  const { data, error } = await supabaseAdmin
    .from("nexora_prompt_versions" as never)
    .select("*")
    .eq("flow", flow)
    .eq("brain", brain)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as PromptVersionRow) ?? null;
}

/** Histórico completo por flow+brain, mais recentes primeiro. */
export async function listPromptVersions(flow: string, brain: string, limit = 50): Promise<PromptVersionRow[]> {
  const { data, error } = await supabaseAdmin
    .from("nexora_prompt_versions" as never)
    .select("*")
    .eq("flow", flow)
    .eq("brain", brain)
    .order("version", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as PromptVersionRow[];
}

export interface VersionMetrics {
  version: number;
  promptHash: string;
  createdAt: string;
  scoreBefore: number | null;
  scoreAfter: number | null;
  logCount: number;
  approvalRate: number;
  avgFinalScore: number;
  avgSemanticScore: number;
  retryRate: number;
  winnerScore: number;
}

/**
 * Prompt Winner Score:
 *   (finalScore * 0.5) + (approvalRate * 0.3) + (retryReduction * 0.2)
 * onde retryReduction = 1 - retryRate (clamped [0,1]).
 * Todos os valores normalizados 0..1 antes de compor, resultado 0..100.
 */
export function computeWinnerScore(m: {
  avgFinalScore: number;
  approvalRate: number;
  retryRate: number;
}): number {
  const finalNorm = clamp01(m.avgFinalScore / 100);
  const approvalNorm = clamp01(m.approvalRate / 100);
  const retryReduction = clamp01(1 - m.retryRate / 100);
  const raw = finalNorm * 0.5 + approvalNorm * 0.3 + retryReduction * 0.2;
  return Math.round(raw * 100);
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

/** Métricas por versão a partir dos logs no janela [createdAt, próxima versão). */
export async function getVersionMetrics(flow: string, brain: string): Promise<VersionMetrics[]> {
  const versions = await listPromptVersions(flow, brain, 100);
  if (!versions.length) return [];

  // logs recentes desta flow+brain (limit alto p/ agrupar por janela).
  const { data: logs, error } = await supabaseAdmin
    .from("nexora_quality_logs" as never)
    .select("created_at, approved, final_score, semantic_score, retries")
    .eq("flow", flow)
    .order("created_at", { ascending: true })
    .limit(5000);
  if (error) throw error;

  type Log = {
    created_at: string;
    approved: boolean | null;
    final_score: number | null;
    semantic_score: number | null;
    retries: number | null;
  };
  const rows = (logs ?? []) as unknown as Log[];

  const sortedAsc = [...versions].sort((a, z) => a.version - z.version);
  const windows: Array<{ v: PromptVersionRow; start: number; end: number }> = sortedAsc.map((v, i) => ({
    v,
    start: new Date(v.created_at).getTime(),
    end: sortedAsc[i + 1] ? new Date(sortedAsc[i + 1].created_at).getTime() : Number.POSITIVE_INFINITY,
  }));

  return windows
    .map(({ v, start, end }) => {
      const bucket = rows.filter((l) => {
        const t = new Date(l.created_at).getTime();
        return t >= start && t < end;
      });
      const total = bucket.length;
      const approved = bucket.filter((l) => l.approved === true).length;
      const withRetry = bucket.filter((l) => Number(l.retries ?? 0) > 0).length;
      const avgFinal = total ? avg(bucket.map((l) => Number(l.final_score ?? 0))) : 0;
      const avgSem = total ? avg(bucket.map((l) => Number(l.semantic_score ?? 0))) : 0;
      const approvalRate = total ? Math.round((approved / total) * 100) : 0;
      const retryRate = total ? Math.round((withRetry / total) * 100) : 0;
      const winnerScore = computeWinnerScore({ avgFinalScore: avgFinal, approvalRate, retryRate });
      return {
        version: v.version,
        promptHash: v.prompt_hash,
        createdAt: v.created_at,
        scoreBefore: v.quality_score_before,
        scoreAfter: v.quality_score_after,
        logCount: total,
        approvalRate,
        avgFinalScore: Math.round(avgFinal),
        avgSemanticScore: Math.round(avgSem),
        retryRate,
        winnerScore,
      };
    })
    .sort((a, z) => z.version - a.version);
}

/** Compara duas versões e retorna delta bruto. */
export async function comparePromptVersions(
  flow: string,
  brain: string,
  a: number,
  b: number,
): Promise<{ a: VersionMetrics | null; b: VersionMetrics | null; delta: Record<string, number> }> {
  const all = await getVersionMetrics(flow, brain);
  const va = all.find((x) => x.version === a) ?? null;
  const vb = all.find((x) => x.version === b) ?? null;
  const delta = {
    approvalRate: (vb?.approvalRate ?? 0) - (va?.approvalRate ?? 0),
    avgFinalScore: (vb?.avgFinalScore ?? 0) - (va?.avgFinalScore ?? 0),
    retryRate: (vb?.retryRate ?? 0) - (va?.retryRate ?? 0),
    winnerScore: (vb?.winnerScore ?? 0) - (va?.winnerScore ?? 0),
  };
  return { a: va, b: vb, delta };
}

function avg(ns: number[]): number {
  if (!ns.length) return 0;
  return ns.reduce((s, n) => s + (Number.isFinite(n) ? n : 0), 0) / ns.length;
}

export const PromptRegistry = {
  registerPromptVersion,
  getActivePromptVersion,
  listPromptVersions,
  getVersionMetrics,
  comparePromptVersions,
  computeWinnerScore,
};
