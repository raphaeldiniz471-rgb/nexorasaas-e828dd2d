import { describe, it, expect } from "vitest";
import { guardPlan } from "./plan-guard";
import { composeApp } from "./compose";
import { BLOCKS_JS } from "./runtime";
const f = { tabs: ["Início"], fields: [{ key: "title", label: "Refeição", type: "text" }, { key: "kcal", label: "Calorias", type: "number" }] };
describe("blocos ricos (Fase 2)", () => {
  it("garrafa, anéis e dias são aceitos da planta da IA", () => {
    const p = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "rings", variant: "triple" }, { type: "hydro", variant: "bottle" }, { type: "days", variant: "strip" }] }] }, f);
    expect(p.screens[0].blocks.map((b) => b.type)).toEqual(["rings", "hydro", "days"]);
    const h = composeApp(p).screens[0];
    expect(h).toContain('data-blk="hydro"');
    expect(h).toContain('data-blk="rings"');
    expect(h).toContain('data-blk="days"');
  });
  it("runtime é JS válido", () => {
    expect(() => new Function(BLOCKS_JS)).not.toThrow();
  });
});
