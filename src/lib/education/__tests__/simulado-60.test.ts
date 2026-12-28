import { describe, it, expect } from "vitest";
import { splitProportional, simulationSlots, SIMULATION_QUESTIONS, SIMULATION_SECONDS_PER_QUESTION } from "../engine";
describe("simulado 60", () => {
  it("tem 60 questões e 3h30", () => { expect(SIMULATION_QUESTIONS).toBe(60); expect(SIMULATION_QUESTIONS * SIMULATION_SECONDS_PER_QUESTION).toBe(12600); });
  it("divisão soma exatamente 60", () => { const r = splitProportional([3, 2, 2, 1, 1], 60); expect(r.reduce((a, b) => a + b, 0)).toBe(60); expect(r[0]).toBe(20); });
  it("slots cobrem 60 questões", () => {
    const bp = [{ questions: 25, topics: ["a", "b", "c"] }, { questions: 35, topics: ["d", "e"] }];
    const s = simulationSlots(bp);
    expect(s.reduce((a, b) => a + b.count, 0)).toBe(60);
  });
});
