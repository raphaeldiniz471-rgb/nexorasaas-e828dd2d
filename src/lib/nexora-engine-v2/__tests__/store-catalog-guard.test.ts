import { describe, it, expect } from "vitest";
import { pickListItems } from "../apps";
import { runEngineV2 } from "../index";
import { synthesizeCatalog } from "../intent";

const P = "Crie uma loja de ternos chamada Ternos Moda com identidade visual nas cores branco e laranja. Botões na cor laranja.\n\nProdutos:\n\nTerno Slim Fit Italiano: R$ 200,00\n\nTerno Clássico Grafite: R$ 190,00\n\nTerno Azul Marinho Prime: R$ 195,00\n\nTerno Preto Tradicional: R$ 185,00\n\nTerno Microfibra Chumbo: R$ 200,00";
const NAMES = ["Terno Slim Fit Italiano", "Terno Clássico Grafite", "Terno Azul Marinho Prime", "Terno Preto Tradicional", "Terno Microfibra Chumbo"];

describe("catálogo explícito da loja", () => {
  for (const [label, p] of [["linhas", P], ["CRLF", P.replace(/\n/g, "\r\n")], ["linha única", P.replace(/\n+/g, " ")]] as const)
    it(`lê os 5 ternos (${label})`, () => {
      const it = pickListItems(p);
      expect(it.map((x) => x.name)).toEqual(NAMES);
      expect(it.map((x) => x.price)).toEqual(["R$ 200,00", "R$ 190,00", "R$ 195,00", "R$ 185,00", "R$ 200,00"]);
    });
  it("loja sem produtos não gera produto-reserva", () => {
    const r = runEngineV2({ prompt: "Crie uma loja chamada Casa Azul" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("NEEDS_PRODUCTS");
  });
  it("sem lista do nicho não inventa 'Modelo N'", () => {
    expect(synthesizeCatalog({ count: 3, noun: "xyzabc", min: null, max: null } as never)).toEqual([]);
  });
});
