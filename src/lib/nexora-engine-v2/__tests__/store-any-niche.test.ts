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

describe("catálogo com promoção 'de R$ por R$' e avaliação 'com N avaliações'", () => {
  test("lê os 6 produtos da Origem & Grão", () => {
    const p = `Crie uma loja de cafés chamada Origem & Grão nas cores (#1F1612) e (#E5A93C).

Banner estilo campanha lifestyle: barista preparando café.

Produtos:
[Mais vendido] Café Bourbon Amarelo Microlote 250g: de R$ 78,00 por R$ 62,00 (nota 4.9 com 340 avaliações) 1280 vendidos /
Café Geisha Especial Premiado 250g: de R$ 145,00 por R$ 125,00 (nota 5.0 com 95 avaliações) 410 vendidos /
[Edição Limitada] Cafeteira Prensa Francesa Vidro Borossilicato: de R$ 240,00 por R$ 199,00 (nota 4.8 com 160 avaliações) 530 vendidos /
Moedor Manual de Precisão Inox com Lâmina Cônica: de R$ 380,00 por R$ 310,00 (nota 4.9 com 210 avaliações) 720 vendidos /
[Lançamento] Chaleira Bico de Ganso Controle de Fluxo 1L: R$ 229,00 (nota 4.7 com 48 avaliações) 180 vendidos /
Xícara Cerâmica Artesanal Esmaltada Fosca 180ml: de R$ 65,00 por R$ 49,90 (nota 4.9 com 88 avaliações) 310 vendidos`;
    const it = pickListItems(p);
    expect(it.length).toBe(6);
    expect(it[0]).toMatchObject({ name: "Café Bourbon Amarelo Microlote 250g", price: "R$ 62,00", old: "R$ 78,00", sold: 1280, tag: "Mais vendido" });
    expect(it[0].rating).toEqual({ score: "4.9", count: 340 });
    expect(it[4]).toMatchObject({ name: "Chaleira Bico de Ganso Controle de Fluxo 1L", price: "R$ 229,00", tag: "Lançamento" });
    expect(it[5]).toMatchObject({ name: "Xícara Cerâmica Artesanal Esmaltada Fosca 180ml", price: "R$ 49,90", old: "R$ 65,00" });
  });
});
