import { describe, it, expect } from "vitest";
import { simulationAccess } from "../engine";
describe("marcos de simulado por duração", () => {
  it("120 dias tem 6 marcos a cada 20 dias", () => expect(simulationAccess("2026-01-01", new Date("2026-01-02"), [], 120).days).toEqual([20, 40, 60, 80, 100, 120]));
  it("30 dias mantém 10, 20 e 30", () => expect(simulationAccess("2026-01-01", new Date("2026-01-02"), [], 30).days).toEqual([10, 20, 30]));
});
