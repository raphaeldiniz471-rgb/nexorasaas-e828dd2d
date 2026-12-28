import { describe, it, expect } from "vitest";
import { editV2 } from "../editor";
const mk = (items: any[]) => `<html><title>JL</title><script type="application/json" id="nx-data">${JSON.stringify({ brand: "JL Moda", items })}</script></html>`;
const items = () => [{ name: "Roupa 1", price: "R$ 200,00", description: null }, { name: "Roupa 2", price: "R$ 190,00", description: null }, { name: "Roupa 3", price: "R$ 150,00", description: null }];
const data = (h: string) => JSON.parse(h.match(/id="nx-data">([\s\S]*?)<\/script>/)![1]);
describe("editor V2 linguagem natural", () => {
  it("renomeia vários produtos por posição", () => {
    const r = editV2(mk(items()), "Muda o nome da roupa 1 para casaco pro o da roupa 2 para roupa braba e o da roupa 3 para casaco premium");
    const d = data(r.html);
    expect(d.items.map((x: any) => x.name)).toEqual(["Casaco Pro", "Roupa Braba", "Casaco Premium"]);
    expect(d.brand).toBe("JL Moda");
  });
  it("adiciona mais 2 produtos com preço médio", () => {
    const d = data(editV2(mk(items()), "Adiciona mais 2 produtos").html);
    expect(d.items).toHaveLength(5);
    expect(d.items[4].price).toBe("R$ 180,00");
  });
  it("remove por posição", () => {
    const d = data(editV2(mk(items()), "deleta o produto 2").html);
    expect(d.items.map((x: any) => x.name)).toEqual(["Roupa 1", "Roupa 3"]);
  });
  it("preço sem R$", () => {
    const d = data(editV2(mk(items()), "muda o preço da roupa 3 para 180").html);
    expect(d.items[2].price).toBe("R$ 180,00");
  });
  it("renomeia produto pelo nome atual", () => {
    const d = data(editV2(mk(items()), "troca o nome de Roupa 2 para Jaqueta Preta").html);
    expect(d.items[1].name).toBe("Jaqueta Preta");
  });
  it("nome da loja continua funcionando", () => {
    expect(data(editV2(mk(items()), "agora a loja se chama Urban X").html).brand).toBe("Urban X");
  });
});
