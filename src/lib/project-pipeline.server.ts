/**
 * Nexora — Pipeline Oficial de Geração de Projetos.
 *
 * Fluxo determinístico:
 *   Prompt → Intent → Niche → Blueprint → Project → UI → Runtime → Quality Gate
 *          → (APPROVED | AUTO_REPAIR → Gate | BLOCK_DELIVERY)
 *          → Pipeline Monitor → Learning Engine
 */
import { detectIntent, type IntentResult } from "./intent-engine";
import {
  evaluateProjectQualityGate,
  consolidateGateStatus,
  QualityGateBlockedError,
  type QualityGateResult,
  type GateStatus,
} from "./project-quality-gate.server";
import { applyRepair, planRepair, type RepairPlan } from "./auto-repair-engine";
import { detectNiche } from "./niche-library.server";
import { recordExecution, type StageTimings } from "./pipeline-monitor.server";
import { composeUI } from "./ui-composer.server";

export type PipelineOutcome = {
  status: GateStatus;
  intent: IntentResult;
  spec: Record<string, unknown>;
  gate: QualityGateResult;
  repair?: { plan: RepairPlan; attempted: boolean };
  metrics: { durationMs: number; stageTimings: StageTimings; repaired: boolean };
};

/** Erro bloqueante de estágio — nunca há continuação com spec parcial. */
export class PipelineStageBlockedError extends Error {
  constructor(readonly code: string, readonly stage: string, detail: string) {
    super(`${code} [${stage}]: ${detail}`);
    this.name = "PipelineStageBlockedError";
  }
}

/**
 * ESTÁGIO OFICIAL ÚNICO de composição de UI. Todo pipeline (inclusive o
 * adaptador SaaS) obtém `blueprint.pages` exclusivamente por aqui.
 * Falha = bloqueio imediato. Sem try/catch, sem spec parcial.
 */
export function runOfficialUiCompositionStage(
  spec: Record<string, unknown>,
  category: string,
  nichePack: ReturnType<typeof detectNiche> | undefined,
  variant: string,
): Record<string, unknown> {
  const out = composeUI(spec as never, category, nichePack ?? undefined, variant) as unknown as Record<string, unknown>;
  const pages = (out as { blueprint?: { pages?: unknown[] } }).blueprint?.pages;
  if (!Array.isArray(pages)) {
    throw new PipelineStageBlockedError(
      "UI_COMPOSITION_FAILED",
      "ui_composer",
      "UI Composer não produziu blueprint.pages",
    );
  }
  return out;
}

export function runProjectPipeline(
  prompt: string,
  initialSpec: unknown,
  category?: string,
  userId?: string | null,
): PipelineOutcome {
  const t0 = Date.now();
  const timings: StageTimings = {};
  const nichePack = detectNiche(prompt);
  const nicheName = (nichePack as unknown as { name?: string } | null)?.name ?? null;

  const tIntent = Date.now();
  const intent = detectIntent(prompt, category);
  timings.intent = Date.now() - tIntent;

  // Materialização oficial (R24) — sem fallback. Falha aqui interrompe o
  // pipeline imediatamente (PROBLEMA 2).
  const tCompose = Date.now();
  const cat = (category ?? (initialSpec as { systemType?: string } | null)?.systemType ?? "saas").toString();
  const variant = `${userId ?? "anon"}::${Date.now().toString(36)}::${Math.random().toString(36).slice(2, 10)}`;
  let spec = runOfficialUiCompositionStage(
    (initialSpec ?? {}) as Record<string, unknown>,
    cat,
    nichePack,
    variant,
  );
  timings.compose_ui = Date.now() - tCompose;


  const tGate1 = Date.now();
  let gate = evaluateProjectQualityGate(prompt, spec, category);
  timings.gate_pass1 = Date.now() - tGate1;
  const firstPass = consolidateGateStatus(gate);
  let status = firstPass;

  const finish = async (outcome: {
    status: GateStatus; error?: string | null; repaired: boolean; repairStages: string[];
  }) => {
    const durationMs = Date.now() - t0;
    await recordExecution({
      userId: userId ?? null,
      prompt, category: category ?? null, niche: nicheName, intent: intent.intent,
      status: outcome.status, firstPassStatus: firstPass, errorCode: outcome.error ?? null,
      repaired: outcome.repaired, repairStages: outcome.repairStages,
      durationMs, stageTimings: timings, reasons: gate.reasons?.slice(0, 6) ?? [],
    });
  };

  if (status === "APPROVED") {
    void finish({ status, error: null, repaired: false, repairStages: [] });
    return { status, intent, spec, gate, metrics: { durationMs: Date.now() - t0, stageTimings: timings, repaired: false } };
  }

  const plan = planRepair(gate);
  if (!plan.repairable) {
    void finish({ status: "BLOCK_DELIVERY", error: gate.errorCode, repaired: false, repairStages: [] });
    console.error("[pipeline] BLOCK_DELIVERY sem reparo possível", { code: gate.errorCode });
    throw new QualityGateBlockedError(gate);
  }

  console.log("[pipeline] AUTO_REPAIR", { stages: plan.stages, code: gate.errorCode });
  const tRepair = Date.now();
  spec = applyRepair(prompt, spec, plan);
  timings.auto_repair = Date.now() - tRepair;

  const tGate2 = Date.now();
  gate = evaluateProjectQualityGate(prompt, spec, category);
  timings.gate_pass2 = Date.now() - tGate2;
  status = consolidateGateStatus(gate);

  if (status !== "APPROVED") {
    void finish({ status: "BLOCK_DELIVERY", error: gate.errorCode, repaired: true, repairStages: plan.stages });
    console.error("[pipeline] BLOCK_DELIVERY após Auto Repair", { code: gate.errorCode });
    throw new QualityGateBlockedError(gate);
  }

  void finish({ status: "APPROVED", error: null, repaired: true, repairStages: plan.stages });
  return {
    status, intent, spec, gate,
    repair: { plan, attempted: true },
    metrics: { durationMs: Date.now() - t0, stageTimings: timings, repaired: true },
  };
}
