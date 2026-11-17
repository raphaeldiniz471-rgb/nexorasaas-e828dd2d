import { describe, it, expect } from "vitest";
import { advanceJob, newJob, jobProgress } from "./jobs";

const clock = (step = 1000) => { let t = 0; return () => (t += step); };

describe("fila de jobs SaaS", () => {
  it("conclui todas as etapas quando há orçamento", async () => {
    const j = await advanceJob(newJob("a", 0), async () => ({ ok: true }), clock());
    expect(j.step).toBe("done");
    expect(jobProgress(j)).toBe(100);
  });
  it("pausa ao faltar tempo e retoma no próximo polling", async () => {
    const j1 = await advanceJob(newJob("b", 0), async () => ({ ok: true }), clock(7000));
    expect(j1.step).not.toBe("done");
    const j2 = await advanceJob(j1, async () => ({ ok: true }), clock());
    expect(j2.step).toBe("done");
  });
  it("repara no máximo 2 vezes e depois falha", async () => {
    const j = await advanceJob(newJob("c", 0), async (s) => (s === "guard" ? { ok: false, issues: ["NO_RLS"], repairTo: "plan" } : { ok: true }), clock());
    expect(j.step).toBe("failed");
    expect(j.repairs).toBe(2);
    expect(j.issues).toEqual(["NO_RLS"]);
  });
});
