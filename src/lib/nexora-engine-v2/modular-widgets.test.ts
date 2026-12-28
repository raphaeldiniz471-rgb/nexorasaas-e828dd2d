import { describe, it, expect } from "vitest";
import { widgetKind, extractFeatures } from "./app-modular";

describe("widgets do app modular", () => {
  it("classifica cada função no componente certo", () => {
    expect(widgetKind("Registro diário de dor")).toBe("scale");
    expect(widgetKind("Hidratação")).toBe("water");
    expect(widgetKind("Checklist de medicamentos")).toBe("dose");
    expect(widgetKind("Diário de sintomas")).toBe("journal");
    expect(widgetKind("Metas de mobilidade")).toBe("goal");
    expect(widgetKind("Plano de exercícios de fisioterapia com timer")).toBe("session");
    expect(widgetKind("Anamnese inicial")).toBe("task");
  });
  it("extractFeatures anexa o tipo", () => {
    const f = extractFeatures("App que deve ter treino de força, hidratação e diário de humor.");
    expect(f.map((x) => x.k)).toEqual(["session", "water", "journal"]);
  });
});
