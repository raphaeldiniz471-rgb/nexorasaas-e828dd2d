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

import { renderAppV2 } from "../apps";
describe("opções por tipo de produto", () => {
  const html = renderAppV2({ kind: "store", brand: "Loja", items: [{ name: "X", price: "R$ 10,00", description: null }], wa: "" });
  const src = ["shoe", "popt", "szs", "szl", "wear"].map((f) => html.match(new RegExp("function " + f + "\\(n\\)\\{.*?\\}(?=function |\\nvar |var IC)", "s"))?.[0] ?? "").join("\n");
  const popt = new Function(src + "\nreturn popt;")() as (n: string) => [string, string[]];
  test.each([
    ["Camiseta Oversized", "Tamanho", "P"],
    ["Tênis Runner", "Tamanho", "37"],
    ["Whey Protein 900g", "Sabor", "Chocolate"],
    ["Café Especial 250g", "Moagem", "Em grãos"],
    ["Air Fryer 4L", "Voltagem", "110V"],
    ["Perfume Noir", "Volume", "30ml"],
    ["Anel Prata", "Aro", "14"],
  ])("%s → %s", (n, l, first) => {
    expect(popt(n)[0]).toBe(l);
    expect(popt(n)[1][0]).toBe(first);
  });
  test("ternos, mouse e cafeteira sem opção indevida", () => {
    expect(popt("Terno Slim Fit")[1]).toEqual([]);
    expect(popt("Mouse RGB")[1]).toEqual([]);
    expect(popt("Cafeteira Elétrica")[0]).toBe("Voltagem");
  });
});
