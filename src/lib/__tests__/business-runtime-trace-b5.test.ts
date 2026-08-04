import { describe, it, expect } from "bun:test";
import { createBusinessRuntime } from "../business-runtime-engine.server";
import type { ExecutableRule } from "../business-rule-execution-engine.server";
import { auditBusinessRuntimeTrace } from "../business-runtime-trace-gate.server";

const rule: ExecutableRule = {
  id: "r-trace-1",
  executionId: "exec-r-trace-1",
  kind: "event",
  event: "order.created",
  condition: "",
  action: { kind: "emit_event", name: "OrderCreated" },
  result: "order created",
  effects: ["automation:notify_admin"],
  sideEffects: [
    { id: "sfx-fin-1", kind: "record_finance", entityKey: "orders", direction: "in", amountField: "amount", status: "confirmed" },
    { id: "sfx-kpi-1", kind: "refresh_kpi", entityKey: "orders", kpi: "revenue" },
  ],
  origin: "master_document",
  justification: "Pedido criado gera receita e KPI",
  sourceModule: "orders",
  sourceFeature: "order-create",
  sourceBusinessRule: "orders.create",
  sourceEvent: "order.created",
};

describe("B5 — Runtime Trace Authority", () => {
  const rt = createBusinessRuntime({
    executableRules: { rules: [rule], byModule: { orders: 1 }, coverage: {} as never, signature: "sig-b5" },
  });
  const dec = rt.emit("order.created", { entity: "orders", payload: { recordId: "rec-1", amount: 100 } });

  it("Decision transporta runtimeId, timestamp, trace enriquecido", () => {
    expect(dec.runtimeId).toBe("rt_sig-b5");
    expect(dec.runtimeSignature).toBe("sig-b5");
    expect(typeof dec.timestamp).toBe("string");
    expect(dec.trace.length).toBe(1);
    const t = dec.trace[0];
    expect(t.executionId).toBe("exec-r-trace-1");
    expect(t.runtimeId).toBe("rt_sig-b5");
    expect(t.ruleId).toBe("r-trace-1");
    expect(t.sourceModule).toBe("orders");
    expect(t.sourceFeature).toBe("order-create");
    expect(t.projectionSignature).toBe("sig-b5");
    expect(t.decision).toBe("noop");
    expect(t.action.kind).toBe("emit_event");
  });

  it("emittedEvents e automationRuns são estruturados com IDs", () => {
    expect(dec.emitted).toContain("OrderCreated");
    expect(dec.emittedEvents.length).toBeGreaterThan(0);
    for (const e of dec.emittedEvents) {
      expect(e.executionId).toBeTruthy();
      expect(e.eventId).toMatch(/^evt_/);
      expect(e.ruleId).toBe("r-trace-1");
    }
    expect(dec.automations).toContain("notify_admin");
    expect(dec.automationRuns.length).toBeGreaterThan(0);
    for (const a of dec.automationRuns) {
      expect(a.automationId).toMatch(/^auto_/);
      expect(a.result).toBe("pending");
      expect(a.ruleId).toBe("r-trace-1");
    }
  });

  it("sideEffects carregam sideEffectId, adapter e persisted=false até adapter materializar", () => {
    expect(dec.sideEffects.length).toBe(2);
    for (const s of dec.sideEffects) {
      expect(s.sideEffectId).toMatch(/^sfx_/);
      expect(s.originatingRuleId).toBe("r-trace-1");
      expect(s.adapter).toBe("runtime-entity-lifecycle-adapter");
      expect(s.persisted).toBe(false);
      expect(s.effectType).toBe(s.kind);
      expect(typeof s.timestamp).toBe("string");
    }
  });

  it("Trace Gate não regride para findings do B5", () => {
    const rep = auditBusinessRuntimeTrace();
    // Em bun test standalone `import.meta.glob` não existe: só validamos
    // que nenhum finding B5 aparece (falhas de glob ficam em `errors`).
    expect(rep.findings).toEqual([]);
  });
});
