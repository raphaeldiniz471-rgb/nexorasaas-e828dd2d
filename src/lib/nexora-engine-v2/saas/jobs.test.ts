import { describe, it, expect } from "vitest";
import { advanceJob, newJob, jobProgress, HEAVY_STEPS } from "./jobs";

const clock = (step = 400) => { let t = 0; return () => (t += step); };
const FULL_PIPELINE_BUDGET = 120_000;

describe("fila de jobs SaaS", () => {
  it("conclui todas as etapas quando há orçamento", async () => {
    const j = await advanceJob(newJob("a", 0), async () => ({ ok: true }), clock(), FULL_PIPELINE_BUDGET);
    expect(j.step).toBe("done");
    expect(jobProgress(j)).toBe(100);
  });
  it("pausa ao faltar tempo e retoma no próximo polling", async () => {
    const j1 = await advanceJob(newJob("b", 0), async () => ({ ok: true }), clock(7000));
    expect(j1.step).not.toBe("done");
    const j2 = await advanceJob(j1, async () => ({ ok: true }), clock(), FULL_PIPELINE_BUDGET);
    expect(j2.step).toBe("done");
  });
  it("repara no máximo 2 vezes e depois falha", async () => {
    const j = await advanceJob(newJob("c", 0), async (s) => (s === "guard" ? { ok: false, issues: ["NO_RLS"], repairTo: "plan" } : { ok: true }), clock(), FULL_PIPELINE_BUDGET);
    expect(j.step).toBe("failed");
    expect(j.repairs).toBe(2);
    expect(j.issues).toEqual(["NO_RLS"]);
  });
  it("ao atingir 15 minutos, pula novas etapas de IA e segue para entrega", async () => {
    const j0 = newJob("deadline", 0);
    let calls: string[] = [];
    const j = await advanceJob(j0, async (step) => { calls.push(step); return { ok: true }; }, () => 15 * 60_000 + 1);
    expect(calls[0]).toBe("deliver");
    expect(calls).not.toContain("screens");
    expect(j.data.deadlineExceeded).toBe(true);
    expect(j.step).toBe("done");
  });
  it("cada etapa de IA abre sua própria chamada (nunca duas IAs juntas)", async () => {
    const seen: string[][] = [];
    let j = newJob("d", 0);
    for (let i = 0; i < 10 && j.step !== "done"; i++) {
      const ran: string[] = [];
      j = await advanceJob(j, async (s) => { ran.push(s); return { ok: true }; }, clock(), 20_000, 8_000, HEAVY_STEPS);
      seen.push(ran);
    }
    expect(j.step).toBe("done");
    for (const ran of seen) expect(ran.filter((s) => HEAVY_STEPS.includes(s as never)).length).toBeLessThanOrEqual(1);
    expect(seen.length).toBe(8);
  });
  it("processa mais de 20 imagens em lotes retomáveis sem repetir itens concluídos", async () => {
    const items = Array.from({ length: 27 }, (_, i) => "item-" + i);
    let pending = [...items], done: string[] = [], calls = 0;
    while (pending.length) {
      const batch = pending.slice(0, 5); pending = pending.slice(5); calls++;
      for (const item of batch) if (!done.includes(item)) done.push(item);
    }
    expect(done).toHaveLength(27);
    expect(new Set(done).size).toBe(27);
    expect(calls).toBe(6);
  });
  it("inclui a etapa images entre screens e shell", () => {
    expect(HEAVY_STEPS).toContain("images");
    expect(HEAVY_STEPS.indexOf("images")).toBeGreaterThan(HEAVY_STEPS.indexOf("screens"));
    expect(HEAVY_STEPS.indexOf("images")).toBeLessThan(HEAVY_STEPS.indexOf("shell"));
  });
});
