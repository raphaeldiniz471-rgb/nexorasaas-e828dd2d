import { describe, it, expect } from "vitest";
import { normalizeAiEntities, isPlansLabel } from "../saas/planner";

describe("planos nunca viram cadastro", () => {
  it("reconhece rótulos de planos", () => {
    expect(isPlansLabel("Planos Plataforma")).toBe(true);
    expect(isPlansLabel("Planos da Plataforma")).toBe(true);
    expect(isPlansLabel("Pacientes")).toBe(false);
  });
  it("remove a entidade de planos da planta da IA", () => {
    const f = [{ label: "Nome", type: "text", required: true, options: null }, { label: "Telefone", type: "phone", required: false, options: null }];
    const r = normalizeAiEntities([{ label: "Pacientes", singular: "Paciente", fields: f }, { label: "Planos Plataforma", singular: "Plano", fields: f }] as never, "x");
    expect(r?.entities.map((e) => e.slug)).toEqual(["pacientes"]);
  });
});
