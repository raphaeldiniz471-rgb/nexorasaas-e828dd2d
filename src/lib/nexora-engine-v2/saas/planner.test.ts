import { describe, it, expect } from "vitest";
import { normalizeAiEntities } from "./planner";
import { guardRequirements } from "./contract-guard";
import { compileEntitySchema } from "../structure";

describe("planta da IA para SaaS", () => {
  const raw = [
    { label: "Negócios", singular: "Negócio", fields: [{ label: "Título", type: "text", required: true, options: null }, { label: "Valor", type: "money", required: false, options: null }, { label: "Etapa", type: "status", required: false, options: ["Lead", "Fechado"] }, { label: "id", type: "text", required: false, options: null }] },
    { label: "X", singular: "X", fields: [{ label: "A", type: "text", required: true, options: null }] },
  ];
  it("converte, descarta colunas reservadas e entidade com 1 campo", () => {
    const r = normalizeAiEntities(raw, "")!;
    expect(r.entities.map((e) => e.slug)).toEqual(["negocios"]);
    expect(r.entities[0].fields.map((f) => f.name)).toEqual(["titulo", "valor", "etapa"]);
    expect(r.routes.some((x) => x.view === "sobre")).toBe(true);
    expect(normalizeAiEntities(raw, "Sem apresentação")?.routes.some((x) => x.view === "sobre")).toBe(false);
  });
  it("passa no guardião e compila SQL", () => {
    const r = normalizeAiEntities(raw, "")!;
    expect(guardRequirements(r).ok).toBe(true);
    expect(compileEntitySchema("app", r.entities)).toContain("numeric(14,2)");
  });
  it("vazio vira null (leitor nativo assume)", () => expect(normalizeAiEntities([], "")).toBeNull());
});
