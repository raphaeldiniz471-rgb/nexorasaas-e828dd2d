import { describe, expect, it } from "vitest";
import { courseIntensity, simulationAccess, simulationUnlockDays } from "../engine";

describe("duração do curso", () => {
  it("carga diária por duração", () => {
    expect(courseIntensity(30).minutesPerDay).toBe(180);
    expect(courseIntensity(60).minutesPerDay).toBe(120);
    expect(courseIntensity(120).minutesPerDay).toBe(75);
    expect(courseIntensity(180).minutesPerDay).toBe(50);
  });
  it("simulados por duração", () => {
    expect(simulationUnlockDays(30)).toEqual([10, 20, 30]);
    expect(simulationUnlockDays(60)).toEqual([15, 30, 45, 60]);
    expect(simulationUnlockDays(120)).toHaveLength(6);
    expect(simulationUnlockDays(180)).toHaveLength(8);
  });
  it("180 dias não libera antes da hora", () => {
    expect(simulationAccess("2026-01-01", new Date("2026-01-22T12:00:00Z"), [], 180).nextSlot).toBeNull();
    expect(simulationAccess("2026-01-01", new Date("2026-01-23T12:00:00Z"), [], 180).nextSlot).toBe(1);
  });
});
