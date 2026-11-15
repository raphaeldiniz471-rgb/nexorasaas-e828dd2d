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
import { withDeclaredTabs, buildChameleonSpec } from "../chameleon";
import { promptBullets } from "../index";
describe("Fase 1 — itens do pedido viram registros", () => {
  it("itens soltos com marcador são lidos fora da linha de abas", () => {
    expect(promptBullets("Abas: Início, Treinos\n- Café da manhã 07:30 - 450 kcal\n2) Jantar 20:00\nTexto solto")).toEqual(["Café da manhã 07:30 - 450 kcal", "Jantar 20:00"]);
  });
  it("horário sai do nome e vai para o campo Horário; categoria igual ao nome é ligada", () => {
    const base = { ...buildChameleonSpec("app de anotações", "X"), categories: ["Café da Manhã", "Almoço"] };
    const s = withDeclaredTabs(base, [{ title: "Início" }, { title: "Refeições", lines: ["Café da manhã 07:30 - 450 kcal", "Almoço 12:30 - 700 kcal"] }]);
    expect(s.samples.map((x: any) => x.title)).toEqual(["Café da manhã", "Almoço"]);
    expect(s.samples.map((x: any) => x.cat)).toEqual(["Café da Manhã", "Almoço"]);
    expect(s.samples.map((x: any) => x.hora ?? Object.values(x).find((v) => v === "07:30" || v === "12:30"))).toEqual(["07:30", "12:30"]);
  });
});
