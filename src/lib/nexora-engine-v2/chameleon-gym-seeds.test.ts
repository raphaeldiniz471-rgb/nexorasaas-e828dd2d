import { describe, it, expect } from "vitest";
import { buildChameleonSpec, withDeclaredTabs, renderChameleonApp } from "./chameleon";

describe("Etapa 5 — exercícios em qualquer aba", () => {
  const base = buildChameleonSpec("App de treino de musculação IronForge", "IronForge");
  const spec = withDeclaredTabs(base, [
    { title: "Início" },
    { title: "Exercícios", lines: ["- Supino reto (Peito) 4x10 40kg descanso 90s", "- Remada curvada (Costas) 3x12 30kg", "- Agachamento livre (Pernas) 4 séries de 8 reps"] },
    { title: "Perfil", lines: ["Nome 3x10"] },
  ]);
  it("app não nasce vazio", () => expect(spec.samples.length).toBe(3));
  it("lê séries, reps, carga e descanso", () => {
    expect(spec.samples[0]).toMatchObject({ title: "Supino reto", cat: "Peito", sets: "4", reps: "10", load: "40", rest: "90" });
    expect(spec.samples[2]).toMatchObject({ title: "Agachamento livre", sets: "4", reps: "8" });
  });
  it("ignora aba Perfil e renderiza layout de treino", () => {
    expect(spec.samples.some((x) => x.title === "Nome")).toBe(false);
    expect(renderChameleonApp(spec)).toContain("l-gym");
  });
});
