import { describe, expect, it } from "vitest";
import { mapWithConcurrency } from "./async-pool";

describe("bounded outbound work", () => {
  it("keeps at most six requests active and preserves ordering", async () => {
    let active = 0;
    let peak = 0;
    const rows = Array.from({ length: 45 }, (_, i) => i);
    const result = await mapWithConcurrency(rows, 6, async (item) => {
      active++;
      peak = Math.max(active, peak);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active--;
      return item * 2;
    });
    expect(peak).toBe(6);
    expect(active).toBe(0);
    expect(result).toEqual(rows.map((item) => item * 2));
  });
  it("rejects invalid concurrency and propagates failures", async () => {
    await expect(mapWithConcurrency([1], 7, async (x) => x)).rejects.toThrow(RangeError);
    await expect(mapWithConcurrency([1], 0, async (x) => x)).rejects.toThrow(RangeError);
    await expect(mapWithConcurrency([1], 1, async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  });
});