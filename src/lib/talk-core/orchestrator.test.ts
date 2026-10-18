import { describe, it, expect } from "vitest";
import { orchestrate, chooseStrategy, summarize, type Guardian } from "./orchestrator";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("orchestrator", () => {
  it("decompõe, executa em paralelo limitado e verifica", async () => {
    let live = 0, max = 0;
    const research: Guardian = {
      id: "research",
      plan: (u) => (u.kind === "root" ? Array.from({ length: 10 }, (_, i) => ({ guardian: "research" as const, kind: "leaf", input: i, priority: i })) : null),
      run: async (u) => { live++; max = Math.max(max, live); await sleep(5); live--; return (u.input as number) * 2; },
      verify: (_u, o) => typeof o === "number",
    };
    const r = await orchestrate({ guardian: "research", kind: "root", input: null, priority: 1 }, { research }, { maxConcurrency: 3 });
    const s = summarize(r);
    expect(s.units).toBe(11);
    expect(s.verified).toBe(10);
    expect(max).toBeLessThanOrEqual(3);
  });

  it("bloqueia ciclos e respeita orçamento", async () => {
    const loop: Guardian = { id: "code", plan: (u) => [{ guardian: "code", kind: "x", input: u.input, priority: 0 }], run: async () => 1 };
    const r = await orchestrate({ guardian: "code", kind: "x", input: 1, priority: 0 }, { code: loop });
    expect(r.rejected.some((x) => x.reason === "ciclo")).toBe(true);
    const storm: Guardian = { id: "code", plan: (u) => (u.depth < 3 ? Array.from({ length: 50 }, (_, i) => ({ guardian: "code" as const, kind: `k${u.depth}`, input: `${u.id}-${i}`, priority: 0 })) : null), run: async () => 1 };
    const r2 = await orchestrate({ guardian: "code", kind: "root", input: 0, priority: 0 }, { code: storm }, { maxUnits: 30 });
    expect(r2.created).toBe(30);
    expect(r2.rejected.some((x) => x.reason === "orçamento")).toBe(true);
  });

  it("repete após falha e não declara sucesso sem verificação", async () => {
    let n = 0;
    const g: Guardian = { id: "data", run: async () => { n++; if (n === 1) throw new Error("x"); return "ok"; }, verify: (_u, o) => o === "ok" };
    const r = await orchestrate({ guardian: "data", kind: "a", input: 1, priority: 0 }, { data: g });
    const res = [...r.results.values()][0];
    expect(res.ok && res.verified && res.attempts === 2).toBe(true);
    const bad: Guardian = { id: "data", run: async () => "lixo", verify: () => false };
    const r2 = await orchestrate({ guardian: "data", kind: "b", input: 1, priority: 0 }, { data: bad });
    expect([...r2.results.values()][0].ok).toBe(false);
  });

  it("reaproveita cache e escolhe estratégia", async () => {
    const cache = new Map<string, unknown>();
    let calls = 0;
    const g: Guardian = { id: "assistant", run: async () => { calls++; return 1; }, verify: () => true };
    await orchestrate({ guardian: "assistant", kind: "q", input: "a", priority: 0 }, { assistant: g }, {}, cache);
    await orchestrate({ guardian: "assistant", kind: "q", input: "a", priority: 0 }, { assistant: g }, {}, cache);
    expect(calls).toBe(1);
    expect(chooseStrategy({ subtasks: 1, independent: true, cached: false })).toBe("direct");
    expect(chooseStrategy({ subtasks: 4, independent: true, cached: false })).toBe("parallel");
  });

  it("cancela no prazo final", async () => {
    const g: Guardian = { id: "security", run: async () => { await sleep(200); return 1; } };
    const r = await orchestrate({ guardian: "security", kind: "s", input: 1, priority: 0 }, { security: g }, { deadlineMs: 30, unitTimeoutMs: 1000, maxRetries: 0 });
    expect(r.cancelled).toBe(true);
  });

  it("escala para 5.000 unidades lógicas sem estourar concorrência", async () => {
    const g: Guardian = { id: "data", plan: (u) => (u.kind === "root" ? Array.from({ length: 5000 }, (_, i) => ({ guardian: "data" as const, kind: "l", input: i, priority: 0 })) : null), run: async () => 1, verify: () => true };
    const r = await orchestrate({ guardian: "data", kind: "root", input: 0, priority: 0 }, { data: g }, { maxUnits: 6000, maxConcurrency: 16 });
    expect(summarize(r).verified).toBe(5000);
    expect(r.peakConcurrency).toBeLessThanOrEqual(16);
  });
});
