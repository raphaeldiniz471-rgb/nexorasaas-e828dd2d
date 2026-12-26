import { describe, expect, it } from "vitest";
import { advanceJob, newJob } from "./jobs";
import { canBeginDesign, canBeginRepair, nextModule, repairDiagnostic, type RepairRequest } from "./module-work";
describe("modular work budget", () => {
  it("checkpoints one module without consuming retries or running its sibling", async () => {
    const job = { ...newJob("test", 0), step: "operate" as const };
    const run = async () => ({ ok: true as const, again: true as const, data: { moduleResults: [{ id: "a", status: "applied" }] } });
    let calls = 0;
    const result = await advanceJob(job, async () => { calls++; return run(); }, () => 100);
    expect(calls).toBe(1); expect(result.step).toBe("operate"); expect(result.repairs).toBe(0);
    expect(nextModule(["a", "b"], [{ id: "a", status: "applied" }])).toBe("b");
    expect(nextModule(["a"], [{ id: "a", status: "native", reason: "invalid" }])).toBeNull();
  });
  it("permits new creation work before five minutes, not at the ceiling", () => {
    expect(canBeginDesign(1_000, 300_999)).toBe(true);
    expect(canBeginDesign(1_000, 301_000)).toBe(false);
  });
  it("starts at most two AI repairs and never starts one after one minute", () => {
    const request: RepairRequest = { hash: "a", found: [], startedAt: 1_000, attempts: 0 };
    expect(canBeginRepair(request, 60_999)).toBe(true);
    expect(canBeginRepair(request, 61_000)).toBe(false);
    expect(canBeginRepair({ ...request, attempts: 2 }, 1_001)).toBe(false);
  });
  it("sends only allowlisted observations, not browser error instructions", () => {
    expect(repairDiagnostic([{ screen: "sales", kind: "overflow", width: 351, free: true, shell: false }])).toBe('[{"screen":"sales","kind":"overflow","width":351}]');
  });
});