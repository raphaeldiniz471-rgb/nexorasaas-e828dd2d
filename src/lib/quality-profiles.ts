/**
 * NEXORA — Perfis de Qualidade.
 *
 * Centraliza a criticidade de cada fluxo: quando o Quality Brain semântico é
 * obrigatório e quais notas mínimas aplicar. Não altera pipeline nem retry.
 */

export type QualityProfileName = "critical" | "high" | "normal";

export interface QualityProfile {
  semanticRequired: boolean;
  minStructuralScore: number;
  minSemanticScore: number;
}

export const QUALITY_PROFILES: Record<QualityProfileName, QualityProfile> = {
  critical: { semanticRequired: true, minStructuralScore: 85, minSemanticScore: 80 },
  high: { semanticRequired: true, minStructuralScore: 80, minSemanticScore: 75 },
  normal: { semanticRequired: false, minStructuralScore: 70, minSemanticScore: 70 },
};

/** Mapa fluxo → perfil. Fluxos não listados caem em "normal". */
export const FLOW_PROFILE: Record<string, QualityProfileName> = {
  "system-spec": "critical",
  "system-blueprint": "critical",
  "ai-builder": "high",
  creatives: "high",
  "site-generator": "high",
  assistant: "normal",
  "assistant-chat": "normal",
  chatbot: "normal",
  "chatbot-brain": "normal",
  "agenda-ai": "normal",
  "nx-ai-support": "normal",
  "finance-ai": "normal",
};

export function getQualityProfile(flow: string, override?: QualityProfileName): QualityProfile {
  const name = override ?? FLOW_PROFILE[flow] ?? "normal";
  return QUALITY_PROFILES[name];
}

export function getProfileName(flow: string, override?: QualityProfileName): QualityProfileName {
  return override ?? FLOW_PROFILE[flow] ?? "normal";
}
