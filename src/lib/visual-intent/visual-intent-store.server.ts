/**
 * NEXORA — PERSISTÊNCIA DO RACIOCÍNIO VISUAL (traceabilidade + anti-repetição).
 * Server-only: usa admin porque o autor já foi autenticado pelo caller.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { PriorFingerprint } from "./structural-fingerprint";
import type { VisualGenerationPlan } from "./types";

const TABLE = "nexora_visual_intent";

/** Assinaturas recentes do usuário (opcionalmente do mesmo nicho). */
export async function loadPriorFingerprints(userId: string, niche?: string, limit = 12): Promise<PriorFingerprint[]> {
  try {
    let q = supabaseAdmin
      .from(TABLE)
      .select("fingerprint_hash, tokens, niche")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (niche) q = q.eq("niche", niche);
    const { data } = await q;
    return (data ?? []).map((r) => ({ hash: (r as any).fingerprint_hash as string, tokens: ((r as any).tokens as string[]) ?? [] }));
  } catch (e) {
    console.warn("[visual-intent][priors] leitura falhou", (e as Error)?.message);
    return [];
  }
}

export async function saveVisualPlan(args: {
  userId: string;
  projectId: string;
  versionId: string | null;
  plan: VisualGenerationPlan;
  fidelityScore?: number | null;
  /** identidade do CANONICAL VISUAL GENERATION PLAN (rastreabilidade) */
  canonical?: {
    planId: string;
    planVersion: number;
    generationId: string;
    visualFingerprint: string;
    consumers: string[];
    /** V7 — snapshot executável para o Chat Edit reidratar o MESMO plano. */
    sourcePrompt?: string;
    seed?: string;
    tokens?: unknown;
    constraints?: unknown;
    blueprint?: unknown;
    architectureFingerprint?: string | null;
  };
}): Promise<void> {
  try {
    await supabaseAdmin.from(TABLE).insert({
      user_id: args.userId,
      project_id: args.projectId,
      version_id: args.versionId,
      niche: args.plan.interpretation.niche || null,
      fingerprint_hash: args.plan.fingerprint.hash,
      tokens: args.plan.fingerprint.tokens as never,
      opening: args.plan.architecture.opening,
      composition: args.plan.direction.composition,
      specificity: args.plan.interpretation.specificity,
      recomposed: args.plan.recomposed,
      fidelity_score: args.fidelityScore ?? null,
      reasoning: args.plan.reasoning as never,
      traceability: args.plan.traceability as never,
      plan: {
        canonical: args.canonical ?? null,
        interpretation: args.plan.interpretation,
        direction: args.plan.direction,
        architecture: args.plan.architecture,
      } as never,
    });
  } catch (e) {
    console.warn("[visual-intent][save] falhou", (e as Error)?.message);
  }
}
