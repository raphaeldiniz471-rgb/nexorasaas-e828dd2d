import { describe, it, expect } from "vitest";
import { pickListItems, renderAppV2, appAccent } from "../apps";
import { appendPaletteCombo, PALETTE_COMBOS } from "../../color-palettes";

const P = "Crie uma loja de ternos chamada Vanguard Alfaiataria. Produtos: Terno Slim Fit Italiano: R$ 200,00 / Terno Clássico Oxford: R$ 190,00 / Terno Prime Cerimonial: R$ 195,00 / Terno Tradicional Smoking: R$ 185,00 / Terno Microfibra Premium: R$ 200,00";

describe("loja: barra, cor e topo", () => {
  it("lista separada por barra vira 5 produtos com preço", () => {
    const it5 = pickListItems(P);
    expect(it5.map((i) => i.price)).toEqual(["R$ 200,00", "R$ 190,00", "R$ 195,00", "R$ 185,00", "R$ 200,00"]);
    expect(it5[1].name).toBe("Terno Clássico Oxford");
  });
  it("combinação Moderno usa o azul nos botões, não o cinza", () => {
    const out = appendPaletteCombo(P, PALETTE_COMBOS[1]);
    expect(out).toContain("cor principal #1E3A8A");
    expect(appAccent(out).base.toLowerCase()).toBe("#1e3a8a");
  });
  it("loja não mostra ícone de logo ao lado do nome", () => {
    const html = renderAppV2({ kind: "store", brand: "Vanguard", items: [{ name: "Terno", price: "R$ 1", description: null }], wa: "", prompt: P, visuals: { logo: "/x.png" } } as never);
    expect(html).toContain('VS.logo&&D.kind!=="store"');
  });
});
