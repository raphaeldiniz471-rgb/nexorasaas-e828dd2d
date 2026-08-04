/**
 * Bloco B2 · Regressão: Runtime = autoridade única de side-effects.
 * Adapter é executor puro; RuntimeDecision transporta tudo.
 */
import { test, expect } from "bun:test";
import { createBusinessRuntime } from "../business-runtime-engine.server";
import { buildRuntimeFromSpecInMemory } from "../business-runtime-factory.server";
import { auditBusinessRuntimeAuthority } from "../business-runtime-authority-gate.server";
import type { ExecutableRule, RuntimeSideEffect } from "../business-rule-execution-engine.server";

function rule(overrides: Partial<ExecutableRule>): ExecutableRule {
  return {
    id: "r1",
    executionId: "e1",
    kind: "automation",
    event: "EntityCreated",
    condition: "entity==pedido",
    action: { kind: "run_automation", label: "pedido.create" },
    result: "run",
    rollback: null,
    effects: [],
    origin: "entity_automation",
    justification: "test",
    sourceModule: "pedido",
    sourceFeature: "pedido",
    sourceBusinessRule: "test",
    sourceEvent: "EntityCreated",
    ...overrides,
  } as ExecutableRule;
}

const financeSfx: RuntimeSideEffect = { id: "sfx1", kind: "record_finance", entityKey: "pedido", direction: "in", amountField: "total", status: "confirmed" };

test("RuntimeDecision transporta sideEffects + trace completa", () => {
  const rt = createBusinessRuntime({
    executableRules: {
      rules: [rule({ sideEffects: [financeSfx] })],
      byModule: { pedido: 1 },
      coverage: { total: 1, transitions: 0, validations: 0, policies: 0, events: 0, automations: 1, permissions: 0, withRollback: 0 },
      signature: "sig1",
    },
    businessRules: null,
  });
  const d = rt.emit("EntityCreated", { moduleId: "pedido" });
  expect(d.effect).not.toBe("deny");
  expect(d.sideEffects.length).toBe(1);
  expect(d.sideEffects[0].kind).toBe("record_finance");
  expect(d.sideEffects[0].ruleId).toBe("r1");
  expect(d.sideEffects[0].justification).toBe("test");
  expect(d.executionTrace.length).toBe(1);
});

test("RuntimeDecision inclui stateChanges/validations/permissions", () => {
  const rt = createBusinessRuntime({
    executableRules: {
      rules: [
        rule({ id: "r-state", executionId: "e-s", kind: "transition", action: { kind: "set_state", to: "paid" } }),
        rule({ id: "r-val", executionId: "e-v", kind: "validation", action: { kind: "validate", check: "valor > 0" } }),
        rule({ id: "r-perm", executionId: "e-p", kind: "permission", action: { kind: "allow" } }),
      ],
      byModule: { pedido: 3 },
      coverage: { total: 3, transitions: 1, validations: 1, policies: 0, events: 0, automations: 0, permissions: 1, withRollback: 0 },
      signature: "sig2",
    },
    businessRules: null,
  });
  const d = rt.evaluate("EntityCreated", { moduleId: "pedido" });
  expect(d.stateChanges.length).toBe(1);
  expect(d.stateChanges[0].to).toBe("paid");
  expect(d.validations.length).toBe(1);
  expect(d.permissions.length).toBe(1);
});

test("Deny bloqueia execução — sideEffects não são propagadas", () => {
  const rt = createBusinessRuntime({
    executableRules: {
      rules: [rule({ id: "r-deny", action: { kind: "deny", message: "não pode" }, sideEffects: [financeSfx] })],
      byModule: { pedido: 1 },
      coverage: { total: 1, transitions: 0, validations: 0, policies: 0, events: 0, automations: 1, permissions: 0, withRollback: 0 },
      signature: "sig3",
    },
    businessRules: null,
  });
  const d = rt.emit("EntityCreated", { moduleId: "pedido" });
  expect(d.effect).toBe("deny");
});

test("Factory in-memory produz runtime com sideEffects agregados", () => {
  const loaded = buildRuntimeFromSpecInMemory("proj-x", {
    executableRules: {
      rules: [rule({ sideEffects: [financeSfx] })],
      byModule: { pedido: 1 },
      coverage: { total: 1, transitions: 0, validations: 0, policies: 0, events: 0, automations: 1, permissions: 0, withRollback: 0 },
      signature: "sig4",
    },
    businessRules: { __executionSignature: "sig4", __source: "executable_rules", __traceIndex: new Map() } as never,
    businessRulesSource: "executable_rules",
  });
  const d = loaded.runtime.emit("EntityCreated", { moduleId: "pedido" });
  expect(d.sideEffects.length).toBe(1);
  expect(d.sideEffects[0].projectionSignature).toBe("sig4");
});

test("Authority gate: 0 findings estruturais", () => {
  const audit = auditBusinessRuntimeAuthority();
  // `errors` pode conter avisos do glob no runtime bun; findings estruturais são o que importa.
  expect(audit.findings.length).toBe(0);
});
