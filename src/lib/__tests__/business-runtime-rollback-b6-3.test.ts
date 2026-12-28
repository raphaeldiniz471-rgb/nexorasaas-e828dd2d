/**
 * Bloco B6.3 — Rollback & Compensation Authority.
 * Valida:
 *  - LIFO das compensações;
 *  - Executor não engole falha silenciosa;
 *  - Compensações são executadas em ordem inversa quando qualquer etapa falha.
 */
import { describe, it, expect } from "bun:test";
import {
  executeRuntimeDecision,
  executeCompensationChain,
  buildCompensation,
  type RuntimeCompensation,
} from "../business-runtime-rollback-engine.server";
import type {
  RuntimeDecision,
  RuntimeSideEffectExecution,
} from "../business-runtime-engine.server";

function mkEff(id: string, kind: string = "notify"): RuntimeSideEffectExecution {
  return {
    id,
    kind: kind as never,
    entityKey: "x",
    channel: "log",
    sideEffectId: id,
    ruleId: `r_${id}`,
    originatingRuleId: `r_${id}`,
    executionId: `e_${id}`,
    justification: "test",
    sourceModule: "m",
    sourceFeature: "f",
    projectionSignature: "sig",
    effectType: kind,
    adapter: "runtime-entity-lifecycle-adapter",
    persisted: false,
    timestamp: new Date().toISOString(),
  } as RuntimeSideEffectExecution;
}

function mkDecision(effs: RuntimeSideEffectExecution[]): RuntimeDecision {
  return {
    identity: { actorId: "u1", actorType: "saas_user", tenantId: "t1", organizationId: "t1", permissions: [], timestamp: new Date().toISOString() },
    executionMetrics: { duration: 1, rulesEvaluated: 1, sideEffectsExecuted: 1, rollbackTriggered: false, success: true },
    ok: true,
    effect: "allow",
    runtimeId: "rt_test",
    runtimeSignature: "sig",
    timestamp: new Date().toISOString(),
    actions: [],
    transitions: [],
    emitted: [],
    emittedEvents: [],
    automations: [],
    automationRuns: [],
    rollbackChain: [],
    trace: [],
    sideEffects: effs,
    compensationChain: [],
    stateChanges: [],
    validations: [],
    permissions: [],
    executionTrace: [],
  };
}

describe("B6.3 — Rollback & Compensation Authority", () => {
  it("materializa em ordem e não roda compensação quando tudo ok", async () => {
    const applied: string[] = [];
    const decision = mkDecision([mkEff("a"), mkEff("b"), mkEff("c")]);
    const report = await executeRuntimeDecision({
      decision,
      materializeSideEffect: async (e) => {
        applied.push(e.sideEffectId);
        return {
          applied: true,
          compensation: buildCompensation({
            originalEffectId: e.sideEffectId,
            ruleId: e.ruleId,
            executionId: e.executionId,
            justification: "revert",
            rollbackAction: "noop",
            rollbackPayload: {},
            scope: "side_effect",
            execute: async () => {
              applied.push(`revert:${e.sideEffectId}`);
            },
          }),
        };
      },
    });
    expect(report.ok).toBe(true);
    expect(applied).toEqual(["a", "b", "c"]);
    expect(report.materializedEffectIds).toEqual(["a", "b", "c"]);
    expect(report.compensationsExecuted.length).toBe(0);
  });

  it("dispara compensações LIFO quando um side-effect falha", async () => {
    const log: string[] = [];
    const decision = mkDecision([mkEff("a"), mkEff("b"), mkEff("c")]);
    const report = await executeRuntimeDecision({
      decision,
      materializeSideEffect: async (e) => {
        if (e.sideEffectId === "c") throw new Error("boom");
        log.push(`apply:${e.sideEffectId}`);
        return {
          applied: true,
          compensation: buildCompensation({
            originalEffectId: e.sideEffectId,
            ruleId: e.ruleId,
            executionId: e.executionId,
            justification: "revert",
            rollbackAction: "noop",
            rollbackPayload: {},
            scope: "side_effect",
            execute: async () => {
              log.push(`revert:${e.sideEffectId}`);
            },
          }),
        };
      },
    });
    expect(report.ok).toBe(false);
    expect(report.failedEffectId).toBe("c");
    expect(report.failedStage).toBe("side_effect");
    // LIFO: b antes de a.
    expect(log).toEqual(["apply:a", "apply:b", "revert:b", "revert:a"]);
    expect(report.compensationsExecuted.map((c) => c.originalEffectId)).toEqual(["b", "a"]);
  });

  it("registra compensações falhas separadamente", async () => {
    const c1 = buildCompensation({
      originalEffectId: "e1",
      ruleId: "r1",
      executionId: "x1",
      justification: "j",
      rollbackAction: "noop",
      rollbackPayload: {},
      scope: "side_effect",
      execute: async () => {
        throw new Error("undo failed");
      },
    });
    const c2 = buildCompensation({
      originalEffectId: "e2",
      ruleId: "r2",
      executionId: "x2",
      justification: "j",
      rollbackAction: "noop",
      rollbackPayload: {},
      scope: "side_effect",
      execute: async () => {},
    });
    const outcomes = await executeCompensationChain([c1, c2] as RuntimeCompensation[]);
    // LIFO: e2 first (ok), then e1 (fail).
    expect(outcomes[0].originalEffectId).toBe("e2");
    expect(outcomes[0].ok).toBe(true);
    expect(outcomes[1].originalEffectId).toBe("e1");
    expect(outcomes[1].ok).toBe(false);
    expect(outcomes[1].message).toContain("undo failed");
  });
});
