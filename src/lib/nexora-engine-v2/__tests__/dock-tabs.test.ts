import { describe, it, expect } from "vitest";
import { dockTabs } from "../app-modular";
describe("barra inferior blindada", () => {
  it("sempre 4 abas com ids fixos", () => {
    for (const n of [null, "fitness", "skincare", "estudos", "financas"]) expect(dockTabs(n).map((t) => t[0])).toEqual(["home", "week", "prog", "prof"]);
  });
  it("nomes seguem o nicho", () => {
    expect(dockTabs(null, "app de academia")[0][2]).toBe("Treino");
    expect(dockTabs(null, "rotina de pele")[0][2]).toBe("Rotina");
    expect(dockTabs(null, "estudos ENEM")[1][2]).toBe("Cronograma");
  });
});
