import { describe, it, expect } from "vitest";
import { renderTabbedApp, wantsRoutine } from "../prompt-tabs";
const tabs = [{ title: "Início", lines: ["Corte degradê - R$ 65,00"] }, { title: "Barbeiros", lines: ["João"] }];
describe("rotina só quando pedida", () => {
  it("barbearia não recebe rotina", () => {
    expect(renderTabbedApp("Don", "App de barbearia com abas Início e Barbeiros", tabs)).not.toContain("Marcar presença hoje");
  });
  it("academia sem pedido não recebe rotina", () => {
    expect(wantsRoutine("Loja de suplementos para academia")).toBe(false);
  });
  it("pedido explícito recebe rotina", () => {
    expect(renderTabbedApp("Fit", "App de treino para marcar presença na semana", tabs)).toContain("Marcar presença hoje");
  });
});
