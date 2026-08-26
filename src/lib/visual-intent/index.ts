/**
 * NEXORA — AI DESIGN GENERATION ENGINE (orquestrador puro).
 *
 * PROMPT → INTERPRETAÇÃO → DIREÇÃO CRIATIVA → ARQUITETURA DA EXPERIÊNCIA
 * → COMPOSIÇÃO → FINGERPRINT (anti-repetição) → DIRETIVA DE RENDER.
 *
 * Sem side effects (persistência vive em visual-intent-store.server.ts).
 */
import { runCreativeDirector } from "./creative-director-engine";
import { interpretPrompt } from "./prompt-interpreter";
import { buildRenderDirective } from "./render-directive";
import { buildExperienceArchitecture } from "./structural-generation-engine";
import { computeFingerprint, maxSimilarity, recompose, type PriorFingerprint } from "./structural-fingerprint";
import { computeSemanticTokens, nicheStopSet } from "./semantic-fingerprint";
import type { VisualGenerationPlan, VisualReasoning } from "./types";

export * from "./types";
export { interpretPrompt } from "./prompt-interpreter";
export { runCreativeDirector } from "./creative-director-engine";
export { buildExperienceArchitecture } from "./structural-generation-engine";
export { computeFingerprint, similarity, maxSimilarity, recompose, withSemanticTokens } from "./structural-fingerprint";
export {
  computeSemanticTokens,
  extractCopySignals,
  nicheStopSet,
  combinedSimilarity,
  maxCombinedSimilarity,
  weightedSimilarity,
  tagSemantic,
} from "./semantic-fingerprint";
export { auditPromptFidelity, mergeReports, fidelityRepairDirective } from "./prompt-fidelity-gate";
export { auditConstraintViolations, isUnderdetermined } from "./constraint-priority";

export type BuildPlanInput = {
  prompt: string;
  context?: string;
  /** Seed determinística (projectId + nome) — mesma intenção + mesmo seed = mesmo plano. */
  seed: string;
  /** Assinaturas estruturais de projetos recentes (anti-repetição). */
  priorFingerprints?: PriorFingerprint[];
  /** Limite de similaridade aceitável (default 0.72). */
  maxSimilarity?: number;
};

export function buildVisualGenerationPlan(input: BuildPlanInput): VisualGenerationPlan {
  const interpretation = interpretPrompt(input.prompt, input.context);
  let direction = runCreativeDirector(interpretation, input.seed);
  let architecture = buildExperienceArchitecture(interpretation, direction, input.seed);

  // Camada semântica prevista (promessa/tópicos/CTA/argumentos) — permite detectar
  // repetição de IDEIA antes mesmo do HTML existir.
  const nicheTerms = nicheStopSet(interpretation.niche, "site pagina online digital empresa negocio marca cliente servico produto");
  const semanticOf = (a: typeof architecture, d: typeof direction) =>
    computeSemanticTokens(
      {
        headline: `${interpretation.business} ${interpretation.goal}`,
        subheadline: `${interpretation.audience} ${interpretation.positioning} ${interpretation.priorities.join(" ")}`,
        headings: a.sections.map((s) => `${s.kind} ${s.role} ${s.why}`),
        ctas: [d.ctaStrategy.label, d.ctaStrategy.strategy],
        questions: [],
        body: `${interpretation.sourcePrompt} ${interpretation.features.join(" ")} ${interpretation.personality.join(" ")}`,
      },
      nicheTerms,
    );

  let fingerprint = computeFingerprint(direction, architecture, semanticOf(architecture, direction));

  // ANTI-REPETITION: recompõe até 3x quando ficou parecido demais com projetos
  // recentes — do próprio usuário E do mesmo nicho globalmente.
  const limit = input.maxSimilarity ?? 0.72;
  const priors = input.priorFingerprints ?? [];
  let recomposed = false;
  const recomposeLog: string[] = [];
  for (let attempt = 1; attempt <= 3 && maxSimilarity(fingerprint, priors) > limit; attempt++) {
    const r = recompose(interpretation, direction, architecture, attempt, input.seed);
    architecture = r.architecture;
    direction = r.direction;
    recomposeLog.push(...r.changes);
    fingerprint = computeFingerprint(direction, architecture, semanticOf(architecture, direction));
    recomposed = true;
  }


  const reasoning: VisualReasoning = {
    statement: `Este projeto foi desenhado como "${direction.visualLanguage}" porque o pedido indica ${
      interpretation.styles.length ? interpretation.styles.join(", ") : "objetivo comercial sem estilo declarado (decisão da inteligência Nexora)"
    }; a experiência abre em "${architecture.opening}" e conduz o público (${interpretation.audience || "definido pelo negócio"}) até a ação de ${direction.ctaStrategy.strategy}.`,
    decisions: [
      ...direction.reasons,
      ...architecture.sections.map((s) => ({ decision: `seção ${s.kind} (${s.variant})`, why: s.why, evidence: s.evidence })),
    ],
  };

  const plan: Omit<VisualGenerationPlan, "directive" | "traceability"> = {
    version: "NEXORA_AI_DESIGN_ENGINE_V1",
    interpretation,
    direction,
    architecture,
    fingerprint,
    reasoning,
    recomposed,
    recomposeChanges: recomposeLog,
  };

  const traceability = reasoning.decisions.flatMap((d) =>
    (d.evidence.length ? d.evidence : [{ field: "nexora_intelligence", quote: "decisão autônoma (prompt sem instrução específica)" }]).map((e) => ({
      decision: d.decision,
      source: e.field,
      quote: e.quote,
    })),
  );

  return { ...plan, traceability, directive: buildRenderDirective(plan) };
}
