import { describe, it, expect } from "bun:test";
import { createBusinessRuntime } from "../business-runtime-engine.server";
import type { ExecutableRule } from "../business-rule-execution-engine.server";
import { auditBusinessRuntimeAuthority } from "../business-runtime-authority-gate.server";

const rule: ExecutableRule = {
  id: "r1",
  executionId: "exec-r1",
  kind: "transition",
  event: "order.approve",
  condition: "",
  action: { kind: "set_state", to: "approved" },
  result: "order approved",
  effects: [],
  sideEffects: [],
  origin: "master_document",
  justification: "Aprovação move pedido para approved",
  sourceModule: "orders",
  sourceFeature: "order-approval",
  sourceBusinessRule: "orders.approve",
  sourceEvent: "order.approve",
};

describe("B3 — state changes carregam rastreabilidade completa", () => {
  it("stateChange traz recordId/previousValue vindos do ctx.payload", () => {
    const rt = createBusinessRuntime({
      executableRules: { rules: [rule], byModule: { orders: 1 }, coverage: {} as never, signature: "sig-b3" },
    });
    const dec = rt.evaluate("order.approve", {
      entity: "orders",
      state: "pending",
      payload: { recordId: "rec-1", previousStatus: "pending" },
    });
    expect(dec.stateChanges).toHaveLength(1);
    const ch = dec.stateChanges[0];
    expect(ch.recordId).toBe("rec-1");
    expect(ch.field).toBe("status");
    expect(ch.previousValue).toBe("pending");
    expect(ch.nextValue).toBe("approved");
    expect(ch.ruleId).toBe("r1");
    expect(ch.executionId).toBe("exec-r1");
    expect(ch.justification).toContain("approved");
    expect(typeof ch.timestamp).toBe("string");
  });

  it("Authority Gate audita sem findings (baseline)", () => {
    const report = auditBusinessRuntimeAuthority();
    // Não pode regredir: nenhum mutation direto de status no SaaS gerado.
    const b3 = report.findings.filter((f) =>
      ["DIRECT_STATE_MUTATION", "OBJECT_LITERAL_STATE_MUTATION", "STATE_TRANSITION_OUTSIDE_RUNTIME"].includes(f.code),
    );
    expect(b3).toEqual([]);
  });
});
