import { describe, expect, it } from "vitest";
import { generateAcademyDemo } from "./academy-demo";

describe("native academy demonstration", () => {
  it("generates through the existing native pipeline with all twelve literal exercises and no fabricated progress", () => {
    const result = generateAcademyDemo();
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    expect(result.stages).toContain("app:chameleon-tabs");
    const raw = result.html.match(/id="nx-cham">([\s\S]*?)<\/script>/)?.[1];
    if (!raw) throw new Error("Missing native contract");
    const spec = JSON.parse(raw) as { samples: Array<Record<string, string>>; tabs: string[] };
    expect(spec.samples).toHaveLength(12);
    expect(spec.tabs).toEqual(["Treinos", "Exercícios", "Histórico", "Perfil"]);
    expect(spec.samples[0]).toMatchObject({ title: "Supino reto com barra", sets: "3", reps: "10", rest: "90" });
    expect(spec.samples.every((exercise) => !exercise['load'] && !exercise['sd'] && !exercise['done'])).toBe(true);
  });
});