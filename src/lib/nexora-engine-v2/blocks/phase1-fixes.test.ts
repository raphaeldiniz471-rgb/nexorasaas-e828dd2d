import { describe, it, expect } from "vitest";
import { BLOCKS_JS, BLOCKS_CSS } from "./runtime";
const imgOf = (js: string) => { const m = js.match(/IMG=(\(function\(o\)\{.*?\}\))\(S\.img\|\|\{\}\)/); if (!m) throw new Error("sem IMG"); return new Function("S", `return ${m[1]}(S.img||{})`); };
describe("Fase 1 — correções universais", () => {
  it("foto casa mesmo com maiúscula, acento e espaço diferentes", () => {
    const IMG = imgOf(BLOCKS_JS)({ img: { "Café da Manhã": "a.jpg", "Corte Degradê": "b.jpg" } });
    expect(IMG["café da manhã"]).toBe("a.jpg");
    expect(IMG["Cafe  da manha "]).toBe("a.jpg");
    expect(IMG["corte degrade"]).toBe("b.jpg");
    expect(IMG["Jantar"]).toBeUndefined();
  });
  it("itens sem data entram como de hoje", () => { expect(BLOCKS_JS).toContain("if(x&&!x.at)x.at=Date.now()"); expect(() => new Function(BLOCKS_JS)).not.toThrow(); });
  it("colunas lado a lado esticam até a mesma altura", () => { expect(BLOCKS_CSS).toContain(".nxsp>.nxb>*{flex:1 1 auto}.nxsp>.nxb>h6{flex:0 0 auto}"); });
});
