/**
 * Nexora — Pipeline Oficial de Geração de Projetos.
 *
 * Fluxo determinístico:
 *   Prompt
 *     → Intent Engine
 *     → Niche Engine (Biblioteca Oficial de Nichos)
 *     → Blueprint Engine
 *     → Project Engine
 *     → UI Blueprint Engine
 *     → Runtime Engine
 *     → Quality Gate (consolidador)
 *          ├── APPROVED → Persistência
 *          └── BLOCK_DELIVERY → Auto Repair Engine
 *                                 → reexecuta somente etapas afetadas
 *                                 → Quality Gate
 *                                      ├── APPROVED → Persistência
 *                                      └── BLOCK_DELIVERY → encerra
 *
 * Cada engine tem UMA responsabilidade. O Quality Gate apenas consolida.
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

export type PipelineOutcome = {
  status: GateStatus;
  intent: IntentResult;
  spec: Record<string, unknown>;
  gate: QualityGateResult;
  repair?: { plan: RepairPlan; attempted: boolean };
};

/**
 * Executa o pipeline completo com uma tentativa de Auto Repair.
 * Lança QualityGateBlockedError se, após reparo, o gate ainda bloquear.
 */
export function runProjectPipeline(
  prompt: string,
  initialSpec: unknown,
  category?: string,
): PipelineOutcome {
  const intent = detectIntent(prompt, category);
  let spec = (initialSpec ?? {}) as Record<string, unknown>;

  // 1ª passada
  let gate = evaluateProjectQualityGate(prompt, spec, category);
  let status = consolidateGateStatus(gate);

  if (status === "APPROVED") {
    return { status, intent, spec, gate };
  }

  // Auto Repair
  const plan = planRepair(gate);
  if (!plan.repairable) {
    console.error("[pipeline] BLOCK_DELIVERY sem reparo possível", {
      code: gate.errorCode,
      reasons: gate.reasons.slice(0, 3),
    });
    throw new QualityGateBlockedError(gate);
  }

  console.log("[pipeline] AUTO_REPAIR", {
    stages: plan.stages,
    code: gate.errorCode,
  });
  spec = applyRepair(prompt, spec, plan);

  // 2ª passada (após reparo)
  gate = evaluateProjectQualityGate(prompt, spec, category);
  status = consolidateGateStatus(gate);

  if (status !== "APPROVED") {
    console.error("[pipeline] BLOCK_DELIVERY após Auto Repair", {
      code: gate.errorCode,
      stages: plan.stages,
    });
    throw new QualityGateBlockedError(gate);
  }

  return {
    status,
    intent,
    spec,
    gate,
    repair: { plan, attempted: true },
  };
}
