import { describe, it, expect } from "vitest";
import { inferTools, mergeTools } from "./awareness";
import { buildChameleonSpec, renderChameleonApp } from "./chameleon";

describe("Consciência de Produto", () => {
  it("culinária ganha timer, porções e lista de compras", () => {
    expect(inferTools("Aplicativo de receitas da vovó").map((t) => t.id)).toEqual(["timer", "scaler", "checklist"]);
  });
  it("estudos ganham pomodoro de 25 min", () => {
    const t = inferTools("App para estudar para concurso");
    expect(t[0]).toEqual({ id: "pomodoro", label: "Pomodoro", min: 25 });
  });
  it("IA vence o núcleo, ids desconhecidos viram função sintetizada, máx. 4", () => {
    const m = mergeTools([{ id: "hack", label: "x" }, { id: "timer", label: "Forno", min: 40 }], inferTools("receitas e treino"));
    expect(m[0]).toMatchObject({ id: "custom", label: "x" });
    expect(m[1]).toEqual({ id: "timer", label: "Forno", min: 40 });
    expect(m.length).toBeLessThanOrEqual(4);
  });
  it("o app montado traz as ferramentas funcionando", () => {
    const html = renderChameleonApp(buildChameleonSpec("Aplicativo de receitas", "Sabor"));
    expect(html).toContain('data-tool="timer"');
    expect(html).toContain('data-z="pm"'); // porções vivem no Modo Cozinha (sem duplicar no Início)
  });
});
