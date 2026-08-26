/**
 * NEXORA — PERSISTÊNCIA DO RACIOCÍNIO VISUAL (traceabilidade + anti-repetição).
 * Server-only: usa admin porque o autor já foi autenticado pelo caller.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { PriorFingerprint } from "./structural-fingerprint";
import type { VisualGenerationPlan } from "./types";

const TABLE = "nexora_visual_intent";

export type PriorScope = {
  userId: string;
  /** Nicho detectado — usado para comparação GLOBAL (entre usuários/workspaces). */
  niche?: string | null;
  /** Intenção comercial (goal/strategy) — refina a busca global. */
  intent?: string | null;
  /** Assinaturas recentes do próprio usuário. */
  userLimit?: number;
  /** Assinaturas recentes de QUALQUER usuário no mesmo nicho. */
  globalLimit?: number;
};

/**
 * Assinaturas anteriores para o motor anti-repetição.
 *
 * ESCOPO GLOBAL: além do histórico do próprio usuário, carregamos o histórico
 * recente do MESMO NICHO de todos os usuários. Sem isso a Nexora impediria
 * apenas que um usuário repetisse a si mesmo, e continuaria produzindo milhares
 * de páginas quase idênticas para usuários diferentes do mesmo mercado.
 */
export async function loadPriorFingerprints(scope: PriorScope | string, legacyNiche?: string, legacyLimit = 12): Promise<PriorFingerprint[]> {
  const s: PriorScope =
    typeof scope === "string" ? { userId: scope, niche: legacyNiche, userLimit: legacyLimit } : scope;
  const userLimit = s.userLimit ?? 12;
  const globalLimit = s.globalLimit ?? 40;

  const rows: PriorFingerprint[] = [];
  const seen = new Set<string>();
  const push = (data: unknown, scopeTag: "user" | "global") => {
    for (const r of (data as Array<Record<string, unknown>>) ?? []) {
      const hash = r["fingerprint_hash"] as string | undefined;
      if (hash && seen.has(hash)) continue;
      if (hash) seen.add(hash);
      rows.push({ hash, tokens: (r["tokens"] as string[]) ?? [], scope: scopeTag });
    }
  };

  try {
    const own = await supabaseAdmin
      .from(TABLE)
      .select("fingerprint_hash, tokens, niche")
      .eq("user_id", s.userId)
      .order("created_at", { ascending: false })
      .limit(userLimit);
    push(own.data, "user");
  } catch (e) {
    console.warn("[visual-intent][priors][user] leitura falhou", (e as Error)?.message);
  }

  if (s.niche) {
    try {
      const global = await supabaseAdmin
        .from(TABLE)
        .select("fingerprint_hash, tokens, niche")
        .eq("niche", s.niche)
        .order("created_at", { ascending: false })
        .limit(globalLimit);
      push(global.data, "global");
    } catch (e) {
      console.warn("[visual-intent][priors][global] leitura falhou", (e as Error)?.message);
    }
  }

  return rows;
}


export async function saveVisualPlan(args: {
  userId: string;
  projectId: string;
  versionId: string | null;
  plan: VisualGenerationPlan;
  fidelityScore?: number | null;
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
        interpretation: args.plan.interpretation,
        direction: args.plan.direction,
        architecture: args.plan.architecture,
      } as never,
    });
  } catch (e) {
    console.warn("[visual-intent][save] falhou", (e as Error)?.message);
  }
}
