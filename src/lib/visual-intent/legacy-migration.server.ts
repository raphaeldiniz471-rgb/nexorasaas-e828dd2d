/**
 * NEXORA V8 — MIGRAÇÃO SEGURA DE PROJETOS LEGADOS.
 *
 *   LEGACY PROJECT → EXTRACT VISUAL SIGNALS → CANONICAL PLAN →
 *   PROJECT DESIGN TOKENS → BLUEPRINT → SNAPSHOT → legacy=false
 *
 * Nenhum projeto é convertido silenciosamente: sucesso e falha são
 * telemetrados e, quando a migração não é segura, `legacy=true` permanece
 * explícito com `legacyReason`.
 */
import { deriveUniqueArchitecture } from "../architecture-director";
import { tokensFromVisualPlan, visualFingerprint, type ProjectDesignTokens } from "../design-tokens";
import { buildVisualGenerationPlan } from "./index";
import { extractVisualConstraints, type VisualConstraints } from "./visual-constraints";
import { canonicalGenerationId, resolveCanonicalVisualPlan } from "./visual-generation-plan";
import { saveVisualPlan } from "./visual-intent-store.server";

export type LegacyVisualSignals = {
  fonts: string[];
  radiusMax: number;
  hasShadow: boolean;
  hasGradient: boolean;
  hasMotion: boolean;
  containerPx: number | null;
  centered: boolean;
  /** frase determinística que traduz os sinais para o interpretador semântico */
  derivedPromptSuffix: string;
  evidence: string[];
};

/** Lê a identidade que o HTML legado JÁ possui (preserva o máximo possível). */
export function extractLegacyVisualSignals(html: string): LegacyVisualSignals {
  const h = html || "";
  const fonts = [
    ...new Set(
      [...h.matchAll(/font-family\s*:\s*([^;"}]+)/gi)]
        .map((m) => m[1].split(",")[0].replace(/['"]/g, "").trim())
        .filter((f) => f && !/^(inherit|initial|var\(|system-ui|sans-serif|serif|monospace)$/i.test(f)),
    ),
  ];
  const radii = [...h.matchAll(/border-radius\s*:\s*(\d+)px/gi)].map((m) => Number(m[1]));
  const radiusMax = radii.length ? Math.max(...radii) : 0;
  const hasShadow = /box-shadow\s*:\s*(?!none)[^;}]+/i.test(h);
  const hasGradient = /linear-gradient|radial-gradient/i.test(h);
  const hasMotion = /@keyframes|animation\s*:|transition\s*:/i.test(h);
  const container = [...h.matchAll(/max-width\s*:\s*(\d{3,4})px/gi)].map((m) => Number(m[1]));
  const containerPx = container.length ? Math.max(...container) : null;
  const centered = /text-align\s*:\s*center/i.test(h);

  const evidence: string[] = [];
  const parts: string[] = [];
  if (fonts.length) {
    parts.push(`tipografia ${fonts[0]}`);
    evidence.push(`font-family:${fonts[0]}`);
  }
  if (radiusMax >= 999) parts.push("formas pill");
  else if (radiusMax >= 12) parts.push("cantos arredondados");
  else parts.push("cantos retos");
  evidence.push(`border-radius:${radiusMax}px`);
  parts.push(hasShadow ? "com sombras" : "sem sombras");
  if (hasGradient) parts.push("com gradiente");
  parts.push(hasMotion ? "com animacao" : "sem animacao");
  if (containerPx && containerPx >= 1400) parts.push("layout largo");
  else if (containerPx && containerPx <= 1000) parts.push("layout contido");
  if (containerPx) evidence.push(`max-width:${containerPx}px`);
  if (centered) parts.push("composicao centralizada");

  return {
    fonts,
    radiusMax,
    hasShadow,
    hasGradient,
    hasMotion,
    containerPx,
    centered,
    derivedPromptSuffix: parts.join(", "),
    evidence,
  };
}

export type LegacyMigrationResult = {
  ok: boolean;
  legacy: boolean;
  legacyReason?: string;
  planId?: string;
  planVersion?: number;
  generationId?: string;
  visualFingerprint?: string;
  tokens?: ProjectDesignTokens;
  constraints?: VisualConstraints;
  blueprintKinds?: string[];
  signals?: LegacyVisualSignals;
};

type Telemetry = {
  legacyMigrationAttempt: number;
  legacyMigrationSuccess: number;
  legacyMigrationFailure: number;
  legacyMigrationReason: string | null;
};

/**
 * Constrói o plano canônico de um projeto legado a partir do prompt de origem
 * + sinais visuais reais do HTML atual. Puro (sem I/O) para permitir teste.
 */
export function buildCanonicalFromLegacy(args: {
  projectId: string;
  sourcePrompt: string;
  projectName?: string | null;
  html?: string | null;
}): LegacyMigrationResult {
  const prompt = (args.sourcePrompt || "").trim();
  if (prompt.length < 8) {
    return { ok: false, legacy: true, legacyReason: "SOURCE_PROMPT_INSUFFICIENT" };
  }
  const signals = extractLegacyVisualSignals(args.html ?? "");
  const enriched = signals.derivedPromptSuffix ? `${prompt}. Identidade existente: ${signals.derivedPromptSuffix}.` : prompt;
  const generationId = canonicalGenerationId(args.projectId, `legacy-migration:${prompt}`);
  const seed = `${args.projectId}:${args.projectName ?? ""}:legacy`;

  try {
    const plan = buildVisualGenerationPlan({ prompt: enriched, seed });
    const canonical = resolveCanonicalVisualPlan({ generationId, projectId: args.projectId, prompt: enriched, seed, plan });
    const tokens = tokensFromVisualPlan(plan);
    const constraints = extractVisualConstraints(enriched);
    const architecture = deriveUniqueArchitecture({
      sourcePrompt: enriched,
      projectName: args.projectName ?? undefined,
      seed,
      generationId,
      visualPlan: plan,
    });
    const home = architecture.pages[0];
    return {
      ok: true,
      legacy: false,
      planId: canonical.planId,
      planVersion: canonical.planVersion,
      generationId,
      visualFingerprint: visualFingerprint(tokens),
      tokens,
      constraints,
      blueprintKinds: home ? home.sections.map((s) => s.kind) : [],
      signals,
    };
  } catch (e) {
    return { ok: false, legacy: true, legacyReason: `MIGRATION_ERROR:${(e as Error)?.message ?? "unknown"}` };
  }
}

/** Migração completa com persistência do snapshot canônico. */
export async function migrateLegacyProject(args: {
  projectId: string;
  userId: string;
  versionId?: string | null;
  sourcePrompt: string;
  projectName?: string | null;
  html?: string | null;
}): Promise<LegacyMigrationResult & { telemetry: Telemetry }> {
  const telemetry: Telemetry = {
    legacyMigrationAttempt: 1,
    legacyMigrationSuccess: 0,
    legacyMigrationFailure: 0,
    legacyMigrationReason: null,
  };
  const result = buildCanonicalFromLegacy(args);
  if (!result.ok) {
    telemetry.legacyMigrationFailure = 1;
    telemetry.legacyMigrationReason = result.legacyReason ?? "UNKNOWN";
    console.warn("[V8][legacy-migration] mantido legacy=true", telemetry);
    return { ...result, telemetry };
  }

  try {
    const plan = buildVisualGenerationPlan({
      prompt: args.sourcePrompt,
      seed: `${args.projectId}:${args.projectName ?? ""}:legacy`,
    });
    await saveVisualPlan({
      userId: args.userId,
      projectId: args.projectId,
      versionId: args.versionId ?? null,
      plan,
      canonical: {
        planId: result.planId!,
        planVersion: result.planVersion!,
        generationId: result.generationId!,
        visualFingerprint: result.visualFingerprint!,
        consumers: ["legacy-migration"],
        sourcePrompt: args.sourcePrompt,
        seed: `${args.projectId}:${args.projectName ?? ""}:legacy`,
        tokens: result.tokens,
        constraints: result.constraints,
        blueprint: { home: { sections: result.blueprintKinds } },
        architectureFingerprint: null,
      },
    });
    telemetry.legacyMigrationSuccess = 1;
    console.info("[V8][legacy-migration] projeto migrado", { projectId: args.projectId, planId: result.planId });
    return { ...result, telemetry };
  } catch (e) {
    telemetry.legacyMigrationFailure = 1;
    telemetry.legacyMigrationReason = `PERSIST_ERROR:${(e as Error)?.message ?? "unknown"}`;
    console.warn("[V8][legacy-migration] persistência falhou", telemetry);
    return { ok: false, legacy: true, legacyReason: telemetry.legacyMigrationReason, telemetry };
  }
}
