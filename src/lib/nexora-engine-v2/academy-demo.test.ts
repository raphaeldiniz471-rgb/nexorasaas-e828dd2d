import { describe, expect, it } from "vitest";
import { generateAcademyDemo } from "./academy-demo";
import cover from "@/assets/academia-cover.png.asset.json";

describe("native academy demonstration", () => {
  it("generates through the universal pipeline with all twelve literal exercises, the cover, and no fabricated progress", () => {
    const result = generateAcademyDemo();
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    expect(result.stages).toContain("universal:chameleon-tabs");
    const raw = result.html.match(/id="nx-cham">([\s\S]*?)<\/script>/)?.[1];
    if (!raw) throw new Error("Missing native contract");
    const spec = JSON.parse(raw) as { samples: Array<Record<string, string>>; tabs: string[]; hero?: string | null };
    expect(spec.samples).toHaveLength(12);
    expect(spec.tabs).toEqual(["Treinos", "Exercícios", "Histórico", "Perfil"]);
    expect(spec.hero).toBe(cover.url);
    expect(spec.samples[0]).toMatchObject({ title: "Supino reto com barra", sets: "3", reps: "10", rest: "90" });
    expect(spec.samples.every((exercise) => !exercise['load'] && !exercise['sd'] && !exercise['done'])).toBe(true);
  });
});