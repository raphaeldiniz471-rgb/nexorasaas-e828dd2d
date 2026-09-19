/**
 * NEXORA ASSISTANT — LOGS INTERNOS DE QUALIDADE (server-only).
 * Registra intenção detectada, fontes, validações e bloqueios para medir
 * taxa de bloqueio, correções e falhas de interpretação. Nunca expõe payload
 * sensível: apenas metadados estruturados.
 */
import type { GuardIssue } from "./response-guard";
import type { ResolvedIntent } from "./context";

export type QualityEvent = {
  userId: string;
  intent: string;
  inheritedContext: string[];
  requiredData: string[];
  sourcesUsed: string[];
  factCount: number;
  missingData: string[];
  blocked: boolean;
  blockReasons: string[];
  regenerated: boolean;
  clarificationAsked: boolean;
  userCorrection: boolean;
  answerStrategy: "model" | "model_regenerated" | "deterministic" | "missing_data" | "clarification" | "native";
};

export function buildQualityEvent(params: {
  userId: string;
  resolved: ResolvedIntent;
  sources: string[];
  factCount: number;
  missing: string[];
  issues: GuardIssue[];
  regenerated: boolean;
  clarificationAsked: boolean;
  strategy: QualityEvent["answerStrategy"];
}): QualityEvent {
  return {
    userId: params.userId,
    intent: params.resolved.intent,
    inheritedContext: params.resolved.inherited,
    requiredData: params.resolved.analysis.requiredData,
    sourcesUsed: params.sources,
    factCount: params.factCount,
    missingData: params.missing,
    blocked: params.issues.length > 0,
    blockReasons: params.issues.map((i) => i.code),
    regenerated: params.regenerated,
    clarificationAsked: params.clarificationAsked,
    userCorrection: params.resolved.analysis.isCorrection,
    answerStrategy: params.strategy,
  };
}

export async function recordQualityEvent(event: QualityEvent): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("assistant_quality_events" as never).insert({
      user_id: event.userId,
      intent: event.intent,
      required_data: event.requiredData,
      sources_used: event.sourcesUsed,
      fact_count: event.factCount,
      missing_data: event.missingData,
      inherited_context: event.inheritedContext,
      blocked: event.blocked,
      block_reasons: event.blockReasons,
      regenerated: event.regenerated,
      clarification_asked: event.clarificationAsked,
      user_correction: event.userCorrection,
      answer_strategy: event.answerStrategy,
    } as never);
  } catch (err) {
    console.error("[assistant-quality] falha ao registrar evento:", (err as Error)?.message);
  }
}
