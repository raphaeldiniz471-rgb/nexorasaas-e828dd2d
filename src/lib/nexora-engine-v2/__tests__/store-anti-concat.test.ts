import { describe, expect, it } from "bun:test";
import { pickListItems } from "../apps";

const L = "Terno Slim Fit Italiano: R$ 200,00 / Terno Clássico Oxford: R$ 190,00 / Terno Prime: R$ 195,00 / Terno Smoking: R$ 185,00 / Terno Micro: R$ 200,00";

describe("trava anti-concatenação de produtos", () => {
  it("histórico com 'produtos:' anterior não engole a lista real", () => {
    expect(pickListItems("Quais produtos: ainda não sei\nCrie a loja. Produtos: " + L)).toHaveLength(5);
  });
  it("lista com vírgulas vira um produto por preço", () => {
    const r = pickListItems("Produtos: Terno A R$ 10, Terno B R$ 20, Terno C R$ 30");
    expect(r.map((i) => i.price)).toEqual(["R$ 10", "R$ 20", "R$ 30"]);
  });
  it("nenhum nome fica com preço dentro", () => {
    for (const i of pickListItems("Produtos: " + L)) expect(i.name).not.toContain("R$");
  });
});
