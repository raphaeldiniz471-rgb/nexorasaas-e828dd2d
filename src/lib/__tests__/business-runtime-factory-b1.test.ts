import { test, expect } from "bun:test";
import { buildRuntimeFromSpecInMemory, BusinessRuntimeFactoryError } from "../business-runtime-factory.server";
import { createBusinessRuntime, EmptyRuntimeForbidden } from "../business-runtime-engine.server";
import { auditBusinessRuntimeFactory } from "../business-runtime-factory-gate.server";

test("engine bloqueia runtime vazio sem legacy", () => {
  expect(() => createBusinessRuntime({})).toThrow(EmptyRuntimeForbidden);
  expect(() => createBusinessRuntime({ executableRules: null })).toThrow(/EMPTY_RUNTIME_FORBIDDEN/);
});

test("engine permite legacy explícito", () => {
  const rt = createBusinessRuntime({ __legacy: true });
  expect(rt.ruleCount).toBe(0);
  expect(rt.signature).toBe("runtime:legacy");
});

test("factory bloqueia spec sem executableRules em projeto moderno", () => {
  expect(() => buildRuntimeFromSpecInMemory("p1", {})).toThrow(BusinessRuntimeFactoryError);
  expect(() => buildRuntimeFromSpecInMemory("p1", { businessRules: null })).toThrow(/EXECUTABLE_RULES_MISSING/);
});

test("factory bloqueia rules vazias", () => {
  expect(() =>
    buildRuntimeFromSpecInMemory("p1", {
      executableRules: { rules: [], signature: "x" } as any,
      businessRules: { __executionSignature: "x", __source: "executable_rules" } as any,
      businessRulesSource: "executable_rules",
    }),
  ).toThrow(/EXECUTABLE_RULES_EMPTY/);
});

test("factory exige legacy autorizado explicitamente", () => {
  expect(() =>
    buildRuntimeFromSpecInMemory("p1", { businessRulesSource: "legacy", __legacy: true }),
  ).toThrow(/EXECUTABLE_RULES_MISSING/); // sem legacyAuthorized => modern path
  const loaded = buildRuntimeFromSpecInMemory(
    "p1",
    { businessRulesSource: "legacy", __legacy: true },
    { legacyAuthorized: true },
  );
  expect(loaded.runtimeSource).toBe("legacy");
});

test("factory constrói runtime moderno com rules reais", () => {
  const spec = {
    executableRules: {
      signature: "sig-1",
      rules: [{ id: "r1", executionId: "e1", sourceBusinessRule: "b1", justification: "j", sourceModule: "m", triggers: [], actions: [], conditions: [] } as any],
    } as any,
    businessRules: { __executionSignature: "sig-1", __source: "executable_rules" } as any,
    businessRulesSource: "executable_rules" as const,
  };
  const loaded = buildRuntimeFromSpecInMemory("p1", spec);
  expect(loaded.runtimeSource).toBe("executable_rules");
  expect(loaded.ruleCount).toBe(1);
});

test("gate audit estrutural passa (0 findings)", () => {
  const r = auditBusinessRuntimeFactory();
  const nonGlobFindings = r.findings;
  expect(nonGlobFindings.length).toBe(0);
});
