import { describe, expect, test } from "bun:test";
import { pickListItems } from "../apps";

describe("catálogo de qualquer nicho", () => {
  test("cafeteria com Cardápio e linhas sem dois-pontos", () => {
    const r = pickListItems("Crie uma loja de café chamada Grão.\nCardápio:\nCafé Especial 250g R$ 45,00\nCafé Moído 500g R$ 70,00\nPrensa Francesa R$ 120,00");
    expect(r.map((x) => x.price)).toEqual(["R$ 45,00", "R$ 70,00", "R$ 120,00"]);
    expect(r[0].name).toBe("Café Especial 250g");
  });
  test("eletrônicos com Catálogo em linha com |", () => {
    const r = pickListItems("Loja gamer. Catálogo: Mouse RGB: R$ 150,00 | Teclado Mecânico: R$ 320,00 | Headset 7.1: R$ 280,00");
    expect(r.length).toBe(3);
    expect(r[2]).toMatchObject({ name: "Headset 7.1", price: "R$ 280,00" });
  });
  test("um produto continua sendo um", () => {
    expect(pickListItems("Produtos: Whey Protein: R$ 199,00").length).toBe(1);
  });
});
