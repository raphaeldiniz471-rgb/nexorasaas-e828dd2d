/**
 * ETAPA 14 — MEMÓRIA CRIATIVA DA NEXORA.
 * Persiste cada execução do motor e alimenta o anti-repetição entre projetos.
 * Falha de banco nunca derruba a geração.
 */
import type { EngineRun } from "./types";
import type { PriorSignature } from "./diversity";

const TABLE = "nexora_engine_runs";

export async function loadPriorSignatures(niche: string, limit = 40): Promise<PriorSignature[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from(TABLE)
      .select("fingerprint_hash, fingerprint_tokens")
      .eq("niche", niche)
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data ?? []).map((r: any) => ({ hash: String(r.fingerprint_hash ?? ""), tokens: (r.fingerprint_tokens ?? []) as string[] }));
  } catch {
    return [];
  }
}

export async function persistEngineRun(run: EngineRun): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from(TABLE).insert({
      project_id: run.projectId,
      niche: run.briefing.niche,
      engine_version: run.version,
      fingerprint_hash: run.fingerprint.hash,
      fingerprint_tokens: run.fingerprint.tokens,
      similarity: run.fingerprint.similarity,
      recompose_attempts: run.fingerprint.recomposeAttempts,
      briefing: run.briefing,
      strategy: run.strategy,
      copy_brief: run.copy,
      architecture: run.architecture,
      design_tokens: run.design,
      composition: run.composition,
      assets: run.assets,
      qa: run.qa,
      score: run.score,
      repairs: run.repairs,
      stages: run.stages,
    });
  } catch {
    /* memória criativa é best-effort */
  }
}
