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

  let spec = (initialSpec ?? {}) as Record<string, unknown>;

  // Materialização oficial (R24) — antes dos auditores. Garante Landing pública,
  // Auth e Product no blueprint.pages para qualquer entrypoint do pipeline.
  const tCompose = Date.now();
  try {
    if (!(spec as { blueprint?: unknown }).blueprint) {
      (spec as { blueprint?: unknown }).blueprint = { pages: [] };
    }
    const cat = (category ?? (spec as { systemType?: string }).systemType ?? "saas").toString();
    const variant = `${userId ?? "anon"}::${Date.now().toString(36)}::${Math.random().toString(36).slice(2, 10)}`;
    spec = composeUI(spec as never, cat, nichePack ?? undefined, variant) as unknown as Record<string, unknown>;
  } catch (e) {
    console.warn("[pipeline] composeUI falhou (seguindo com spec bruto):", (e as Error).message);
  }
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
