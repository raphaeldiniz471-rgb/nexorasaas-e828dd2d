import { describe, expect, it } from "vitest";
import { answer, isQuestion, suggest } from "../editor/advisor";
import type { V2Data } from "../editor";

const d: V2Data = { kind: "store", brand: "Origem & Grão", items: [
  { name: "Café Geisha", price: "R$ 125,00", description: null, image: "x.jpg" },
  { name: "Moedor Manual", price: "R$ 310,00", description: null, image: null },
], cloud: { app: "a", pay: null }, visuals: { hero: null } };

describe("consultor editorial V2", () => {
  it("separa pergunta de pedido de mudança", () => {
    expect(isQuestion("quantos produtos tenho?")).toBe(true);
    expect(isQuestion("como funciona o frete")).toBe(true);
    expect(isQuestion("mude o preço do Moedor para R$ 300")).toBe(false);
    expect(isQuestion("Mude o nome da loja para JL Store")).toBe(false);
  });
  it("responde com os produtos e preços reais", () => {
    const a = answer(d, "quantos produtos tenho?");
    expect(a).toContain("2 produto(s)");
    expect(a).toContain("R$ 125,00");
    expect(a).toContain("R$ 310,00");
  });
  it("frete grátis a partir de R$ 199", () => {
    expect(answer(d, "como funciona o frete?")).toContain("R$ 199,00");
  });
  it("sugere pagamento e foto que faltam", () => {
    const s = suggest(d);
    expect(s[0]).toContain("pagamento");
    expect(s[1]).toContain("Moedor Manual");
  });
});
