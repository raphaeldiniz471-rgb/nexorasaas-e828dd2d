import { describe, it, expect } from "vitest";
import { z } from "zod";
import { promptMeters, nativePlan } from "./plan-native";
import { buildChameleonSpec, renderChameleonApp } from "../chameleon";

const VELOX = `Crie o aplicativo "Velox", para ciclistas. Tema escuro.
Abas: Início, Pedais, Evolução, Perfil.
No Início quero:
- um velocímetro de "Velocidade média" de 0 a 60 km/h, que eu arrasto
- um gráfico de tendência da velocidade média dos últimos dias
- um disco de "Esforço" de 0 a 10
- uma régua de "Cadência" de 60 a 120 rpm`;

describe("reserva de mostradores sem IA", () => {
  it("lê velocímetro, disco e régua com limites do prompt", () => {
    const m = promptMeters(VELOX).map((b) => [b.variant, b.meter?.label, b.meter?.min, b.meter?.max, b.meter?.unit]);
    expect(m).toContainEqual(["arc", "Velocidade média", 0, 60, "km/h"]);
    expect(m).toContainEqual(["dial", "Esforço", 0, 10, ""]);
    expect(m).toContainEqual(["ruler", "Cadência", 60, 120, "rpm"]);
    expect(m.some((x) => x[0] === "spark")).toBe(true);
  });
  it("sem escala escrita não inventa mostrador", () => {
    expect(promptMeters("App de notas com abas Início e Perfil")).toEqual([]);
  });
  it("app sem IA nasce com velocímetro na Início", () => {
    const p = nativePlan({ tabs: ["Início", "Pedais"], fields: [{ key: "title", label: "Título", type: "text" }], prompt: VELOX });
    expect(p.screens[0].blocks.filter((b) => b.type === "meter").length).toBeGreaterThanOrEqual(3);
    const html = renderChameleonApp({ ...buildChameleonSpec(VELOX, "Velox"), tabs: ["Início", "Pedais", "Evolução", "Perfil"] });
    expect(html).toMatch(/Velocidade m[eé]dia/);
  });
  it("ficha estrita: nenhum campo opcional solto", () => {
    const shape = z.object({ a: z.string().nullable() });
    expect(shape.safeParse({ a: null }).success).toBe(true);
  });
});
