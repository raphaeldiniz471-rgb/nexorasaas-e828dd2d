/**
 * NEXORA V7 — CONTEXTO CANÔNICO DO CHAT EDIT (server-only).
 *
 * Toda edição com impacto visual carrega OBRIGATORIAMENTE o plano canônico do
 * projeto: planId, planVersion, visualFingerprint, ProjectDesignTokens,
 * visualConstraints, blueprint e architectureFingerprint.
 *
 * Projeto sem plano moderno → caminho LEGACY explícito (`legacy=true`),
 * registrado em telemetria. NUNCA se cria um plano paralelo.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { ProjectDesignTokens } from "../design-tokens";
import {
  EMPTY_VISUAL_CONSTRAINTS,
  extractVisualConstraints,
  type VisualConstraints,
} from "../visual-intent/visual-constraints";
import {
  canonicalGenerationId,
  hydrateLegacyVisualPlan,
} from "../visual-intent/visual-generation-plan";

const TABLE = "nexora_visual_intent";

export type CanonicalEditContext = {
  legacy: boolean;
  planId: string;
  planVersion: number;
  generationId: string;
  visualFingerprint: string;
  architectureFingerprint: string | null;
  tokens: ProjectDesignTokens;
  constraints: VisualConstraints;
  blueprint: unknown | null;
  sourcePrompt: string;
};

type StoredCanonical = {
  planId?: string;
  planVersion?: number;
  generationId?: string;
  visualFingerprint?: string;
  sourcePrompt?: string;
  seed?: string;
  tokens?: ProjectDesignTokens;
  constraints?: VisualConstraints;
  blueprint?: unknown;
  architectureFingerprint?: string;
};

/** Carrega (ou hidrata) o plano canônico do projeto. Nunca cria um 2º plano. */
export async function loadCanonicalEditContext(args: {
  projectId: string;
  userId: string;
  projectName?: string | null;
  sourcePrompt?: string | null;
}): Promise<CanonicalEditContext> {
  let row: Record<string, unknown> | null = null;
  try {
    const { data } = await supabaseAdmin
      .from(TABLE)
      .select("plan, fingerprint_hash, created_at")
      .eq("project_id", args.projectId)
      .eq("user_id", args.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    row = (data as Record<string, unknown> | null) ?? null;
  } catch (e) {
    console.warn("[chat-edit][canonical] leitura falhou", (e as Error)?.message);
  }

  const plan = (row?.["plan"] ?? null) as
    | { canonical?: StoredCanonical; interpretation?: { visualConstraints?: VisualConstraints }; architecture?: unknown }
    | null;
  const canonical = plan?.canonical ?? undefined;
  const prompt = canonical?.sourcePrompt ?? args.sourcePrompt ?? args.projectName ?? "";

  if (canonical?.tokens && canonical.planId) {
    return {
      legacy: false,
      planId: canonical.planId,
      planVersion: canonical.planVersion ?? 1,
      generationId: canonical.generationId ?? canonicalGenerationId(args.projectId, prompt),
      visualFingerprint: canonical.visualFingerprint ?? canonical.tokens.fingerprint,
      architectureFingerprint: canonical.architectureFingerprint ?? null,
      tokens: canonical.tokens,
      constraints:
        canonical.constraints ?? plan?.interpretation?.visualConstraints ?? extractVisualConstraints(prompt),
      blueprint: canonical.blueprint ?? plan?.architecture ?? null,
      sourcePrompt: prompt,
    };
  }

  /* ── LEGACY: sem plano moderno persistido ─────────────────────────────── */
  const generationId = canonicalGenerationId(args.projectId, prompt || args.projectId);
  const hydrated = hydrateLegacyVisualPlan({
    generationId,
    prompt: prompt || args.projectName || "site",
    seed: `${args.projectId}:legacy`,
  });
  console.log("[chat-edit][canonical]", { projectId: args.projectId, legacy: true, planId: hydrated.planId });
  return {
    legacy: true,
    planId: hydrated.planId,
    planVersion: hydrated.planVersion,
    generationId,
    visualFingerprint: hydrated.fingerprint,
    architectureFingerprint: null,
    tokens: hydrated.tokens,
    constraints: plan?.interpretation?.visualConstraints ?? (prompt ? extractVisualConstraints(prompt) : EMPTY_VISUAL_CONSTRAINTS),
    blueprint: plan?.architecture ?? null,
    sourcePrompt: prompt,
  };
}

/** Persiste a NOVA VERSÃO visual criada por uma edição (mesmo planId). */
export async function persistChatEditVisualState(args: {
  userId: string;
  projectId: string;
  versionId: string | null;
  context: CanonicalEditContext;
  tokens: ProjectDesignTokens;
  constraints: VisualConstraints;
  planVersion: number;
  visualFingerprint: string;
  fidelityScore: number | null;
  editPrompt: string;
}): Promise<void> {
  try {
    await supabaseAdmin.from(TABLE).insert({
      user_id: args.userId,
      project_id: args.projectId,
      version_id: args.versionId,
      fingerprint_hash: args.visualFingerprint,
      tokens: [] as never,
      fidelity_score: args.fidelityScore,
      plan: {
        canonical: {
          planId: args.context.planId,
          planVersion: args.planVersion,
          generationId: args.context.generationId,
          visualFingerprint: args.visualFingerprint,
          sourcePrompt: args.context.sourcePrompt,
          tokens: args.tokens,
          constraints: args.constraints,
          blueprint: args.context.blueprint,
          architectureFingerprint: args.context.architectureFingerprint,
          origin: "chat-edit",
          editPrompt: args.editPrompt.slice(0, 300),
        },
      } as never,
    });
  } catch (e) {
    console.warn("[chat-edit][canonical][persist] falhou", (e as Error)?.message);
  }
}
