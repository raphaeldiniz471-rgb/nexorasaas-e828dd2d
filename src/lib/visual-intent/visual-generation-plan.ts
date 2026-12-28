/**
 * NEXORA — CANONICAL VISUAL GENERATION PLAN V1.
 *
 * ÚNICA AUTORIDADE DE CRIAÇÃO DE DIREÇÃO VISUAL DO PIPELINE.
 *
 *   USER PROMPT → PROMPT INTERPRETER → CANONICAL VISUAL PLAN
 *      → ProjectDesignTokens → Architecture Director → Renderer
 *      → LLM Directive → Fallback → Visual Fidelity Gate → Telemetry
 *
 * REGRAS NÃO NEGOCIÁVEIS:
 *  1. Uma geração (`generationId`) possui NO MÁXIMO 1 plano canônico.
 *  2. Nenhum consumidor pode criar uma segunda direção visual.
 *  3. Regeneração é EXPLÍCITA (`regenerateVisualPlan`) e cria planVersion+1,
 *     preservando rastreabilidade do plano anterior.
 *  4. Downstream é determinístico: mesmo prompt + mesmo seed = mesmo plano.
 */
import { buildVisualGenerationPlan } from "./index";
import type { PriorFingerprint } from "./structural-fingerprint";
import type { VisualGenerationPlan } from "./types";
import { tokensFromVisualPlan, type ProjectDesignTokens } from "../design-tokens";

export type VisualPlanSource = "created" | "reused" | "regenerated" | "hydrated-legacy";

export type CanonicalVisualPlan = {
  version: "NEXORA_CANONICAL_VISUAL_PLAN_V1";
  planId: string;
  planVersion: number;
  generationId: string;
  source: VisualPlanSource;
  createdAt: string;
  sourcePrompt: string;
  sourceSignals: string[];
  seed: string;
  /** plano estrutural/criativo (interpretation + direction + architecture) */
  plan: VisualGenerationPlan;
  /** tokens executáveis derivados DO MESMO plano (fonte visual única) */
  tokens: ProjectDesignTokens;
  /** fingerprint determinístico das decisões visuais (não só do prompt) */
  fingerprint: string;
  /** diretiva textual serializada (LLM) — apenas representação do plano */
  directive: string;
  /** planos anteriores desta geração (V1, V2, ...) para rastreabilidade */
  history: Array<{ planId: string; planVersion: number; fingerprint: string; reason: string }>;
  consumers: string[];
};

type Palette = Parameters<typeof tokensFromVisualPlan>[1];

export type ResolvePlanInput = {
  generationId: string;
  prompt: string;
  context?: string;
  seed?: string;
  priorFingerprints?: PriorFingerprint[];
  palette?: Palette;
  sourceSignals?: string[];
};

const REGISTRY = new Map<string, CanonicalVisualPlan>();
const CREATIONS = new Map<string, number>();
const DIVERGENCES = new Map<string, number>();

function hash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * FINGERPRINT VISUAL determinístico: tipografia, container, ritmo, densidade,
 * grid, radius, composição, imagery, motion e estratégia de cor.
 */
export function canonicalVisualFingerprint(tokens: ProjectDesignTokens, plan: VisualGenerationPlan): string {
  const parts = [
    tokens.typography.displayFamily,
    tokens.typography.bodyFamily,
    tokens.layout.container,
    tokens.layout.sectionRhythm,
    tokens.layout.density,
    tokens.layout.gridStrategy,
    tokens.shape.radiusName,
    tokens.composition.heroComposition,
    tokens.composition.sectionComposition,
    tokens.composition.alignment,
    tokens.imagery.ratioName,
    tokens.imagery.treatment,
    tokens.motion.profile,
    tokens.color.mode,
    plan.direction.colors.surfaceStrategy,
    plan.architecture.opening,
  ];
  return `vfp_${hash(parts.join("|"))}`;
}

function build(input: ResolvePlanInput, planVersion: number, source: VisualPlanSource, history: CanonicalVisualPlan["history"], seedSuffix = ""): CanonicalVisualPlan {
  const seed = `${input.seed || `${input.generationId}:${input.prompt.slice(0, 160)}`}${seedSuffix}`;
  const plan = buildVisualGenerationPlan({
    prompt: input.prompt,
    context: input.context,
    seed,
    priorFingerprints: input.priorFingerprints,
  });
  const tokens = tokensFromVisualPlan(plan, input.palette);
  const fingerprint = canonicalVisualFingerprint(tokens, plan);
  return {
    version: "NEXORA_CANONICAL_VISUAL_PLAN_V1",
    planId: `vpl_${hash(`${input.generationId}|${seed}|${fingerprint}|v${planVersion}`)}`,
    planVersion,
    generationId: input.generationId,
    source,
    createdAt: new Date().toISOString(),
    sourcePrompt: input.prompt,
    sourceSignals: input.sourceSignals ?? plan.interpretation.styles ?? [],
    seed,
    plan,
    tokens,
    fingerprint,
    directive: plan.directive,
    history,
    consumers: [],
  };
}

/**
 * CRIA OU REUTILIZA o plano canônico da geração.
 * Esta é a ÚNICA porta de entrada permitida para direção visual.
 */
export function resolveCanonicalVisualPlan(input: ResolvePlanInput, consumer = "unknown"): CanonicalVisualPlan {
  const existing = REGISTRY.get(input.generationId);
  if (existing) {
    if (!existing.consumers.includes(consumer)) existing.consumers.push(consumer);
    // DIVERGENCE GUARD: uma segunda tentativa de criação com prompt diferente
    // é registrada como erro — o plano original PREVALECE.
    if (existing.sourcePrompt !== input.prompt) {
      DIVERGENCES.set(input.generationId, (DIVERGENCES.get(input.generationId) ?? 0) + 1);
      console.error("[visual-plan][divergence] Multiple visual generation plans detected", {
        generationId: input.generationId,
        canonicalPlanId: existing.planId,
        attemptedBy: consumer,
      });
    }
    console.log("[visual-plan]", {
      visualPlanReused: true,
      visualPlanId: existing.planId,
      visualPlanVersion: existing.planVersion,
      visualFingerprint: existing.fingerprint,
      visualPlanConsumers: existing.consumers,
    });
    return existing;
  }
  const created = build(input, 1, "created", []);
  created.consumers.push(consumer);
  REGISTRY.set(input.generationId, created);
  CREATIONS.set(input.generationId, 1);
  console.log("[visual-plan]", {
    visualPlanCreated: true,
    visualPlanId: created.planId,
    visualPlanVersion: created.planVersion,
    visualFingerprint: created.fingerprint,
    visualPlanSource: created.source,
    visualPlanConsumers: created.consumers,
  });
  return created;
}

/** Plano canônico já resolvido desta geração (sem criar nada). */
export function getCanonicalVisualPlan(generationId: string): CanonicalVisualPlan | undefined {
  return REGISTRY.get(generationId);
}

/** REGENERAÇÃO EXPLÍCITA: V1 → V2, mantendo rastreabilidade de V1. */
export function regenerateVisualPlan(input: ResolvePlanInput, reason: string): CanonicalVisualPlan {
  const current = REGISTRY.get(input.generationId);
  const nextVersion = (current?.planVersion ?? 0) + 1;
  const history = current
    ? [...current.history, { planId: current.planId, planVersion: current.planVersion, fingerprint: current.fingerprint, reason }]
    : [];
  const next = build(input, nextVersion, "regenerated", history, `#v${nextVersion}`);
  REGISTRY.set(input.generationId, next);
  CREATIONS.set(input.generationId, (CREATIONS.get(input.generationId) ?? 0) + 1);
  console.log("[visual-plan]", {
    visualPlanRegenerated: true,
    visualPlanId: next.planId,
    visualPlanVersion: next.planVersion,
    visualFingerprint: next.fingerprint,
    previousPlanId: current?.planId ?? null,
    reason,
  });
  return next;
}

/**
 * LEGACY: projeto antigo sem plano persistido é HIDRATADO para o mesmo
 * contrato canônico — nunca fica sem direção visual.
 */
export function hydrateLegacyVisualPlan(input: ResolvePlanInput): CanonicalVisualPlan {
  const existing = REGISTRY.get(input.generationId);
  if (existing) return existing;
  const plan = build(input, 1, "hydrated-legacy", []);
  REGISTRY.set(input.generationId, plan);
  CREATIONS.set(input.generationId, 1);
  return plan;
}

/** Marca um consumidor (Architecture Director, Renderer, Fallback, Gate...). */
export function markVisualPlanConsumer(generationId: string, consumer: string): void {
  const plan = REGISTRY.get(generationId);
  if (plan && !plan.consumers.includes(consumer)) plan.consumers.push(consumer);
}

export type VisualPlanTelemetry = {
  generationId: string;
  visualPlanId: string | null;
  visualPlanVersion: number;
  visualFingerprint: string | null;
  visualPlanSource: VisualPlanSource | null;
  visualPlanConsumers: string[];
  visualPlanCount: number;
  visualPlanRegenerated: boolean;
  visualPlanDivergence: number;
  multipleVisualPlansPerGeneration: boolean;
};

export function visualPlanTelemetry(generationId: string): VisualPlanTelemetry {
  const plan = REGISTRY.get(generationId);
  const creations = CREATIONS.get(generationId) ?? 0;
  const divergence = DIVERGENCES.get(generationId) ?? 0;
  return {
    generationId,
    visualPlanId: plan?.planId ?? null,
    visualPlanVersion: plan?.planVersion ?? 0,
    visualFingerprint: plan?.fingerprint ?? null,
    visualPlanSource: plan?.source ?? null,
    visualPlanConsumers: plan?.consumers ?? [],
    // planVersion>1 é regeneração EXPLÍCITA, não divergência.
    visualPlanCount: plan ? 1 : 0,
    visualPlanRegenerated: (plan?.planVersion ?? 0) > 1,
    visualPlanDivergence: divergence,
    multipleVisualPlansPerGeneration: divergence > 0,
  };
}

/** Encerra a geração (libera memória). Telemetria deve ser lida antes. */
export function endVisualGeneration(generationId: string): void {
  REGISTRY.delete(generationId);
  CREATIONS.delete(generationId);
  DIVERGENCES.delete(generationId);
}

/** Uso em testes: zera o registro global. */
export function __resetVisualPlanRegistry(): void {
  REGISTRY.clear();
  CREATIONS.clear();
  DIVERGENCES.clear();
}

/** ID determinístico de geração (projeto + intenção). */
export function canonicalGenerationId(...parts: Array<string | null | undefined>): string {
  return `gen_${hash(parts.filter(Boolean).join("|"))}`;
}
