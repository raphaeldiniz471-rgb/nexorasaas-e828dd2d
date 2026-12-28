/**
 * NEXORA — NICHE TRACER (temporário / auditoria)
 * Rastreia o valor de `niche` em cada etapa do pipeline SaaS.
 * Detecta ORIGIN_NICHE_SWITCH quando um estágio altera o nicho definido antes.
 * Uso: `traceNiche("stage", ctx, { niche: "academia" })`
 */
export type GenerationContext = {
  runId: string;
  prompt: string;
  kind?: string | null;
  category?: string | null;
  niche?: string | null;
  blueprintNiche?: string | null;
  packNiche?: string | null;
  generatedEntities?: string[];
  trail: Array<{ stage: string; niche?: string | null; extra?: unknown }>;
};

const RUNS = new Map<string, GenerationContext>();

export function newGenerationContext(prompt: string): GenerationContext {
  const runId = `gen_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const ctx: GenerationContext = { runId, prompt, trail: [] };
  RUNS.set(runId, ctx);
  console.log(`[niche-trace] START ${runId} promptLen=${prompt?.length ?? 0}`);
  return ctx;
}

export function getGenerationContext(runId: string | null | undefined): GenerationContext | null {
  return runId ? RUNS.get(runId) ?? null : null;
}

function norm(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).toLowerCase().trim();
  return s || null;
}

/**
 * traceNiche — registra estágio e detecta troca de nicho.
 * Retorna true se detectou ORIGIN_NICHE_SWITCH.
 */
export function traceNiche(
  stage: string,
  ctx: GenerationContext | null | undefined,
  patch: Partial<Pick<GenerationContext, "kind" | "category" | "niche" | "blueprintNiche" | "packNiche" | "generatedEntities">> & { extra?: unknown },
): boolean {
  if (!ctx) {
    console.log(`[niche-trace] ${stage} (no-ctx) niche=${patch.niche ?? "-"}`);
    return false;
  }
  const prevNiche = norm(ctx.niche);
  const nextNiche = norm(patch.niche ?? patch.blueprintNiche ?? patch.packNiche ?? ctx.niche);
  ctx.trail.push({ stage, niche: nextNiche, extra: patch.extra });

  if (patch.kind !== undefined) ctx.kind = patch.kind;
  if (patch.category !== undefined) ctx.category = patch.category;
  if (patch.niche !== undefined) ctx.niche = patch.niche;
  if (patch.blueprintNiche !== undefined) ctx.blueprintNiche = patch.blueprintNiche;
  if (patch.packNiche !== undefined) ctx.packNiche = patch.packNiche;
  if (patch.generatedEntities !== undefined) ctx.generatedEntities = patch.generatedEntities;

  const switched = !!prevNiche && !!nextNiche && prevNiche !== nextNiche;
  const bpVsPack =
    norm(ctx.blueprintNiche) && norm(ctx.packNiche) && norm(ctx.blueprintNiche) !== norm(ctx.packNiche);

  console.log(
    `[niche-trace] ${ctx.runId} :: ${stage} :: niche=${nextNiche ?? "-"} ` +
      `kind=${ctx.kind ?? "-"} category=${ctx.category ?? "-"} ` +
      `bpNiche=${ctx.blueprintNiche ?? "-"} packNiche=${ctx.packNiche ?? "-"}`,
  );

  if (switched) {
    console.error(
      `[niche-trace] ORIGIN_NICHE_SWITCH at "${stage}" ${prevNiche} → ${nextNiche} (runId=${ctx.runId})`,
    );
  }
  if (bpVsPack) {
    console.error(
      `[niche-trace] ORIGIN_NICHE_SWITCH (blueprint≠pack) at "${stage}" bp=${ctx.blueprintNiche} pack=${ctx.packNiche} (runId=${ctx.runId})`,
    );
  }
  return switched || !!bpVsPack;
}

export function dumpNicheTrail(ctx: GenerationContext | null | undefined): void {
  if (!ctx) return;
  console.log(
    `[niche-trace] TRAIL ${ctx.runId} final niche=${ctx.niche ?? "-"} ` +
      `steps=${ctx.trail.map((t) => `${t.stage}:${t.niche ?? "-"}`).join(" > ")}`,
  );
}
