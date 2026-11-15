import { describe, expect, it } from "bun:test";
import { bentoCard, actionCard, isStyleLine } from "../prompt-tabs";
const tabs = [{ title: "Início", lines: [] }, { title: "Serviços", lines: ["- Corte: R$ 45,00", "- Barba: R$ 35,00"] }] as any;
describe("Fase 1 — sem repetição na tela inicial", () => {
  it("destaques não repetem o item da capa", () => {
    const h = bentoCard(tabs, () => "https://x/y.png", "editorial", "Corte");
    expect(h).not.toContain(">Corte<"); expect(h).toContain(">Barba<");
  });
  it("cartão do dia não repete o item da capa", () => {
    expect(actionCard(tabs, "Corte")).toContain(">Barba<");
  });
  it("instrução de cor/visual não vira conteúdo", () => {
    expect(isStyleLine("Visual escuro com detalhes dourados (#D4A017)")).toBe(true);
    expect(isStyleLine("- Corte: R$ 45,00")).toBe(false);
  });
});
