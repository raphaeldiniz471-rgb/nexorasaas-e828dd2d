import { describe, it, expect } from "vitest";
import { buildChameleonSpec, renderChameleonApp } from "../chameleon";

describe("Camaleão não decide identidade visual", () => {
  it("usa a cor e o tema escuro pedidos no prompt", () => {
    const s = buildChameleonSpec("App de notas chamado QuickNotes, cores roxo e preto, tema escuro", "QuickNotes");
    expect(s.color).toBe("#8e4ec6");
    expect(s.theme).toBe("dark");
    expect(renderChameleonApp(s)).toContain("--bg:#0b0b0d");
  });
  it("respeita cor hexadecimal do prompt", () => {
    expect(buildChameleonSpec("App de tarefas com cor #ff0055", "X").color).toBe("#ff0055");
  });
  it("sem cor no prompt não usa a cor fixa antiga do molde", () => {
    expect(buildChameleonSpec("App de notas", "Y").color).not.toBe("#f59e0b");
  });
});
