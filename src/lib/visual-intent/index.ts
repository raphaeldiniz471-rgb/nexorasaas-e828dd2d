/**
 * NEXORA — AI DESIGN GENERATION ENGINE (orquestrador puro).
 *
 * PROMPT → INTERPRETAÇÃO → DIREÇÃO CRIATIVA → ARQUITETURA DA EXPERIÊNCIA
 * → COMPOSIÇÃO → FINGERPRINT (anti-repetição) → DIRETIVA DE RENDER.
 *
 * Sem side effects (persistência vive em visual-intent-store.server.ts).
 */
import { architectureDirective, buildPageArchitecture, PURPOSE_LIBRARY } from "../visual-architecture";
import { runCreativeDirector } from "./creative-director-engine";
import { interpretPrompt } from "./prompt-interpreter";
import { buildRenderDirective } from "./render-directive";
import { buildExperienceArchitecture } from "./structural-generation-engine";
import { computeFingerprint, maxSimilarity, recompose, type PriorFingerprint } from "./structural-fingerprint";
import type { VisualGenerationPlan, VisualReasoning } from "./types";

export * from "./types";
export { interpretPrompt } from "./prompt-interpreter";
export { runCreativeDirector } from "./creative-director-engine";
export { buildExperienceArchitecture } from "./structural-generation-engine";
export { computeFingerprint, similarity, maxSimilarity, recompose } from "./structural-fingerprint";
export { auditPromptFidelity, mergeReports, fidelityRepairDirective } from "./prompt-fidelity-gate";
export { auditConstraintViolations, isUnderdetermined } from "./constraint-priority";

/** Vocabulário de pedidos explícitos → tipo de seção da arquitetura visual. */
const EXPLICIT_TO_ARCH: Record<string, string> = {
  services: "offer",
  experience: "experience",
  gallery: "gallery",
  team: "people",
  social_proof: "proof",
  location: "location",
  faq: "faq",
  pricing: "pricing",
  scheduling: "scheduling",
  catalog: "catalog",
  blog: "editorialFeed",
  contact: "contact",
  about: "story",
  benefits: "value",
};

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
  const direction = runCreativeDirector(interpretation, input.seed);
  let architecture = buildExperienceArchitecture(interpretation, direction, input.seed);
  let fingerprint = computeFingerprint(direction, architecture);

  // ANTI-REPETITION: recompõe até 3x quando ficou parecido demais com projetos recentes.
  const limit = input.maxSimilarity ?? 0.72;
  const priors = input.priorFingerprints ?? [];
  let recomposed = false;
  for (let attempt = 1; attempt <= 3 && maxSimilarity(fingerprint, priors) > limit; attempt++) {
    architecture = recompose(interpretation, direction, architecture, attempt, input.seed);
    fingerprint = computeFingerprint(direction, architecture);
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

  // VISUAL ARCHITECTURE ENGINE (V42): decide COMO a página se organiza antes
  // de qualquer componente — princípios de arquitetura, nunca template.
  const pageArchitecture = buildPageArchitecture({
    seed: input.seed,
    brand: interpretation.business,
    niche: interpretation.niche,
    business: interpretation.business,
    prompt: interpretation.sourcePrompt,
    audience: interpretation.audience,
    positioning: interpretation.positioning,
    goal: interpretation.goalIntent?.primary || interpretation.goal,
    conversion: direction.ctaStrategy.strategy,
    ctaLabel: interpretation.cta.label,
    composition: direction.composition,
    rhythm: direction.rhythm,
    hierarchy: direction.hierarchy,
    density: direction.density,
    textToImageRatio: direction.textToImageRatio,
    navigation: architecture.navigation,
    contentVolume: interpretation.contentVolume,
    plannedSections: architecture.sections.map((s) => ({
      kind: s.kind,
      priority: s.priority,
      explicit: s.priority >= 100,
      why: s.why,
    })),
    explicitRequests: (interpretation.explicitSectionRequests ?? [])
      .map((k) => EXPLICIT_TO_ARCH[k] ?? k)
      .filter((k) => k in PURPOSE_LIBRARY),
    negativeStructureHints: interpretation.negativeStructureHints ?? [],
    features: interpretation.features,
    hasUserTestimonials: interpretation.features.includes("depoimentos"),
    referenceInfluence: interpretation.references.length ? "strong" : "moderate",
  });

  const plan: Omit<VisualGenerationPlan, "directive" | "traceability"> = {
    version: "NEXORA_AI_DESIGN_ENGINE_V1",
    interpretation,
    direction,
    architecture,
    fingerprint,
    reasoning,
    recomposed,
    pageArchitecture,
  };

  const traceability = reasoning.decisions.flatMap((d) =>
    (d.evidence.length ? d.evidence : [{ field: "nexora_intelligence", quote: "decisão autônoma (prompt sem instrução específica)" }]).map((e) => ({
      decision: d.decision,
      source: e.field,
      quote: e.quote,
    })),
  );

  return {
    ...plan,
    traceability,
    directive: `${buildRenderDirective(plan)}\n${architectureDirective(pageArchitecture)}`,
  };
}

