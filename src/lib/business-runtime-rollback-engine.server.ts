/**
 * NEXORA — BUSINESS RUNTIME ROLLBACK & COMPENSATION ENGINE (Bloco B6.3).
 *
 * AUTORIDADE ÚNICA de execução transacional do Business Runtime.
 *
 * Fluxo obrigatório:
 *   RuntimeDecision → executeRuntimeDecision → materializar side-effects (LIFO stack)
 *   → sucesso: persistir trace
 *   → falha: executeCompensationChain (LIFO) + rollbackStateChange
 *
 * Nenhum adapter pode implementar rollback próprio. Nenhuma falha pode
 * terminar apenas em `console.warn` — toda falha invoca compensação.
 */
import type {
  RuntimeDecision,
  RuntimeSideEffectExecution,
  RuntimeStateChange,
} from "./business-runtime-engine.server";

export type RuntimeCompensation = {
  compensationId: string;
  originalEffectId: string;
  rollbackAction:
    | "delete_inserted_row"
    | "revert_field"
    | "revert_state"
    | "revert_stock"
    | "noop";
  rollbackPayload: Record<string, unknown>;
  ruleId: string;
  executionId: string;
  justification: string;
  scope: "side_effect" | "state_change" | "automation";
  execute: () => Promise<void>;
};

export type MaterializeResult = {
  applied: boolean;
  /** Compensação inversa a ser executada caso QUALQUER passo posterior falhe. */
  compensation: RuntimeCompensation | null;
  detail?: Record<string, unknown>;
};

export type CompensationOutcome = {
  compensationId: string;
  originalEffectId: string;
  scope: RuntimeCompensation["scope"];
  ok: boolean;
  message?: string;
  timestamp: string;
};

export type RollbackReport = {
  ok: boolean;
  materializedEffectIds: string[];
  materializedStateChangeIds: string[];
  failedEffectId?: string;
  failedStage?: "side_effect" | "state_change";
  failureMessage?: string;
  compensationsExecuted: CompensationOutcome[];
  compensationsFailed: CompensationOutcome[];
  timestamp: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Executor oficial de RuntimeDecision. Materializa side-effects e
 * stateChanges numa pilha LIFO; qualquer falha dispara a compensation
 * chain automaticamente.
 */
export async function executeRuntimeDecision(input: {
  decision: RuntimeDecision;
  materializeSideEffect: (
    eff: RuntimeSideEffectExecution,
  ) => Promise<MaterializeResult>;
  materializeStateChange?: (
    ch: RuntimeStateChange,
  ) => Promise<RuntimeCompensation | null>;
}): Promise<RollbackReport> {
  const { decision, materializeSideEffect, materializeStateChange } = input;
  const stack: RuntimeCompensation[] = [];
  const materializedEffectIds: string[] = [];
  const materializedStateChangeIds: string[] = [];

  // 1) Side-effects.
  for (const eff of decision.sideEffects) {
    try {
      const r = await materializeSideEffect(eff);
      if (r.applied) {
        eff.persisted = true;
        materializedEffectIds.push(eff.sideEffectId);
        if (r.compensation) stack.push(r.compensation);
      }
    } catch (e) {
      return await runCompensations(stack, {
        failedEffectId: eff.sideEffectId,
        failedStage: "side_effect",
        failureMessage: (e as Error).message,
        materializedEffectIds,
        materializedStateChangeIds,
      });
    }
  }

  // 2) State changes.
  for (const ch of decision.stateChanges) {
    try {
      if (materializeStateChange) {
        const comp = await materializeStateChange(ch);
        materializedStateChangeIds.push(
          `${ch.ruleId}:${ch.recordId ?? "?"}:${ch.field}`,
        );
        if (comp) stack.push(comp);
      }
    } catch (e) {
      return await runCompensations(stack, {
        failedEffectId: `${ch.ruleId}:${ch.field}`,
        failedStage: "state_change",
        failureMessage: (e as Error).message,
        materializedEffectIds,
        materializedStateChangeIds,
      });
    }
  }

  return {
    ok: true,
    materializedEffectIds,
    materializedStateChangeIds,
    compensationsExecuted: [],
    compensationsFailed: [],
    timestamp: nowIso(),
  };
}

/** Executa a cadeia LIFO de compensações. Nunca engole falha silenciosa. */
export async function executeCompensationChain(
  comps: RuntimeCompensation[],
): Promise<CompensationOutcome[]> {
  const out: CompensationOutcome[] = [];
  for (let i = comps.length - 1; i >= 0; i--) {
    const c = comps[i];
    try {
      await c.execute();
      out.push({
        compensationId: c.compensationId,
        originalEffectId: c.originalEffectId,
        scope: c.scope,
        ok: true,
        timestamp: nowIso(),
      });
    } catch (e) {
      out.push({
        compensationId: c.compensationId,
        originalEffectId: c.originalEffectId,
        scope: c.scope,
        ok: false,
        message: (e as Error).message,
        timestamp: nowIso(),
      });
    }
  }
  return out;
}

export async function rollbackSideEffect(
  comp: RuntimeCompensation,
): Promise<CompensationOutcome> {
  return (await executeCompensationChain([{ ...comp, scope: "side_effect" }]))[0];
}

export async function rollbackStateChange(
  comp: RuntimeCompensation,
): Promise<CompensationOutcome> {
  return (await executeCompensationChain([{ ...comp, scope: "state_change" }]))[0];
}

export async function rollbackAutomation(
  comp: RuntimeCompensation,
): Promise<CompensationOutcome> {
  return (await executeCompensationChain([{ ...comp, scope: "automation" }]))[0];
}

async function runCompensations(
  stack: RuntimeCompensation[],
  meta: {
    failedEffectId: string;
    failedStage: "side_effect" | "state_change";
    failureMessage: string;
    materializedEffectIds: string[];
    materializedStateChangeIds: string[];
  },
): Promise<RollbackReport> {
  const outcomes = await executeCompensationChain(stack);
  const executed = outcomes.filter((o) => o.ok);
  const failed = outcomes.filter((o) => !o.ok);
  return {
    ok: false,
    materializedEffectIds: meta.materializedEffectIds,
    materializedStateChangeIds: meta.materializedStateChangeIds,
    failedEffectId: meta.failedEffectId,
    failedStage: meta.failedStage,
    failureMessage: meta.failureMessage,
    compensationsExecuted: executed,
    compensationsFailed: failed,
    timestamp: nowIso(),
  };
}

export function buildCompensation(input: {
  originalEffectId: string;
  ruleId: string;
  executionId: string;
  justification: string;
  rollbackAction: RuntimeCompensation["rollbackAction"];
  rollbackPayload: Record<string, unknown>;
  scope: RuntimeCompensation["scope"];
  execute: () => Promise<void>;
}): RuntimeCompensation {
  return {
    compensationId: `comp_${input.originalEffectId}_${Date.now().toString(36)}`,
    originalEffectId: input.originalEffectId,
    ruleId: input.ruleId,
    executionId: input.executionId,
    justification: input.justification,
    rollbackAction: input.rollbackAction,
    rollbackPayload: input.rollbackPayload,
    scope: input.scope,
    execute: input.execute,
  };
}
