import { describe, it, expect } from "vitest";
import { guardPlan, goalsOf } from "./plan-guard";
import { composeApp } from "./compose";
import { nativePlan, intentOf } from "./plan-native";
import { BLOCKS_JS, BLOCKS_CSS } from "./runtime";
const nutri = { tabs: ["Início", "Perfil"], fields: [{ key: "title", label: "Refeição", type: "text" }, { key: "kcal", label: "Calorias", type: "number" }, { key: "p", label: "Proteína", type: "number" }] };
describe("Fase 1 — card composto, linha do dia rica e duas colunas", () => {
  it("aceita composite com metas válidas e descarta metas inválidas", () => {
    expect(goalsOf([{ label: "Calorias", target: 2000, unit: "kcal" }, { label: "X", target: -5, unit: "" }, { label: "", target: 10, unit: "" }, { label: "Y", target: "abc" }])).toEqual([{ label: "Calorias", target: 2000, unit: "kcal" }]);
    const p = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "composite", variant: "macros", goals: [{ label: "Calorias", target: 2000, unit: "kcal" }] }, { type: "timeline", variant: "rich" }] }] }, nutri);
    expect(p.screens[0].blocks.map((b) => `${b.type}:${b.variant}`)).toEqual(["composite:macros", "timeline:rich"]);
    const h = composeApp(p).screens[0];
    expect(h).toContain('data-blk="composite"');
    expect(h).toContain("data-gl=");
    expect(h).toContain('data-v="rich"');
  });
  it("split agrupa as 2 peças seguintes numa linha", () => {
    const p = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "split", variant: "tool-pair" }, { type: "hydro", variant: "glass" }, { type: "streak", variant: "week" }] }] }, nutri);
    const h = composeApp(p).screens[0];
    expect(h.match(/<div class="nxsp[^"]*">.*data-blk="hydro".*data-blk="streak".*<\/div><\/div>/)).toBeTruthy();
  });
  it("split sem 2 peças compatíveis é descartado", () => {
    const p = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "hydro", variant: "glass" }, { type: "split", variant: "tool-pair" }, { type: "streak", variant: "week" }] }] }, nutri);
    expect(p.screens[0].blocks.some((b) => b.type === "split")).toBe(false);
  });
  it("sem IA, app de nutrição nasce com card composto e linha do dia rica", () => {
    expect(intentOf(nutri)).toBe("health");
    const types = nativePlan(nutri).screens[0].blocks.map((b) => b.type);
    expect(types).toContain("composite");
    expect(types).toContain("timeline");
  });
  it("runtime continua JS válido e traz os estilos novos", () => {
    expect(() => new Function(BLOCKS_JS)).not.toThrow();
    expect(BLOCKS_JS).toContain("data-tlck");
    expect(BLOCKS_CSS).toContain(".nxsp");
  });
});
