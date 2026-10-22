import { describe, it, expect } from "vitest";
import { pickListItems } from "../apps";
import { parseCatalogIntent } from "../intent";
import { runEngineV2 } from "../index";

const P = `Crie uma loja de ternos chamada Ternos Moda com identidade visual nas cores branco e laranja. Botões na cor laranja.

Produtos:

Terno Slim Fit Italiano: R$ 200,00
Terno Clássico Grafite: R$ 190,00
Terno Azul Marinho Prime: R$ 195,00
Terno Preto Tradicional: R$ 185,00
Terno Microfibra Chumbo: R$ 200,00`;

describe("lista sem numeração e 'uma loja'", () => {
  it("lê os 5 ternos com preço", () => {
    const it5 = pickListItems(P);
    expect(it5.map((x) => x.name)).toEqual(["Terno Slim Fit Italiano", "Terno Clássico Grafite", "Terno Azul Marinho Prime", "Terno Preto Tradicional", "Terno Microfibra Chumbo"]);
    expect(it5.map((x) => x.price)).toEqual(["R$ 200,00", "R$ 190,00", "R$ 195,00", "R$ 185,00", "R$ 200,00"]);
  });
  it("'uma loja' não vira produto", () => {
    expect(parseCatalogIntent("Crie uma loja de roupas chamada X")).toBeNull();
  });
  it("'5 ternos até 200' continua funcionando", () => {
    expect(parseCatalogIntent("cria uma loja com 5 ternos até 200 reais")).toMatchObject({ count: 5, noun: "ternos", max: 200 });
  });
  it("motor entrega 5 ternos, sem 'Loja Modelo'", () => {
    const r = runEngineV2({ prompt: P });
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error(r.reason);
    const d = JSON.parse((r as { html?: string }).html!.match(/id="nx-data">([^<]+)</)![1]);
    expect(d.items).toHaveLength(5);
    expect(d.brand).toBe("Ternos Moda");
    expect(d.lead).not.toMatch(/^Moda com/);
  });
  it("loja só de ternos ganha categorias por estilo (não 'Outros')", () => {
    const r = runEngineV2({ prompt: P });
    const html = (r as { html: string }).html;
    expect(html).toContain('["ternos?\\\\b","Ternos"]');
    expect(html).toContain('"Slim Fit"');
  });
});
