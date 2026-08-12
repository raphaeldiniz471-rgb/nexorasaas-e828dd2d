/**
 * NEXORA — IMPACT-DRIVEN BRAIN SELECTION.
 *
 * Nenhum cérebro é removido do sistema: apenas não é EXECUTADO quando não
 * tem impacto no produto solicitado. A seleção é determinística (intent +
 * sinais do prompt/spec) e auditável.
 */

export type BrainId =
  | "niche_knowledge"
  | "visual_reference_bank"
  | "creative_brain"
  | "landing_copywriter"
  | "saas_presentation_audit"
  | "originality_audit"
  | "business_logic_inference"
  | "pricing_engine"
  | "seo_engine"
  | "marketing_engine";

/** Cérebros exclusivos de produtos com camada de marketing/venda. */
const SAAS_ONLY_BRAINS: BrainId[] = [
  "visual_reference_bank",
  "creative_brain",
  "landing_copywriter",
  "saas_presentation_audit",
  "pricing_engine",
  "seo_engine",
  "marketing_engine",
];

export type BrainSelectionPlan = {
  intent: string;
  executed: BrainId[];
  skipped: BrainId[];
  reasons: Record<string, string>;
  shouldRun: (brain: BrainId) => boolean;
};

const ALL: BrainId[] = [
  "niche_knowledge", "visual_reference_bank", "creative_brain", "landing_copywriter",
  "saas_presentation_audit", "originality_audit", "business_logic_inference",
  "pricing_engine", "seo_engine", "marketing_engine",
];

export function selectBrains(intent: string, spec: Record<string, unknown> = {}): BrainSelectionPlan {
  const normalized = String(intent || "saas").toLowerCase();
  const skipped = new Set<BrainId>();
  const reasons: Record<string, string> = {};

  if (normalized === "application") {
    for (const b of SAAS_ONLY_BRAINS) {
      skipped.add(b);
      reasons[b] = "APPLICATION_PIPELINE: cérebro exclusivo de SaaS/marketing sem impacto no aplicativo";
    }
    // Originalidade compara landings de nicho; aplicativo interno não tem par externo.
    skipped.add("originality_audit");
    reasons["originality_audit"] = "APPLICATION_PIPELINE: auditoria de originalidade é de camada pública";
  }

  // Deep audits pesados só em modo explícito (background/benchmark).
  if (spec["deepAudit"] === true) {
    skipped.delete("originality_audit");
    delete reasons["originality_audit"];
  }

  return {
    intent: normalized,
    executed: ALL.filter((b) => !skipped.has(b)),
    skipped: [...skipped],
    reasons,
    shouldRun: (brain: BrainId) => !skipped.has(brain),
  };
}
