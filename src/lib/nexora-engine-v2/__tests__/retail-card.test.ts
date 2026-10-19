import { describe, it, expect } from "vitest";
import { pickListItems } from "../apps";

describe("dados comerciais do card só vêm do prompt", () => {
  it("lê preço anterior, nota, vendidos e selo escritos pelo dono", () => {
    const [x] = pickListItems("Produtos:\n1. Tênis Street de R$ 349,90 por R$ 289,90 nota 4.8 (124) 520 vendidos [Mais vendido]");
    expect(x.name).toBe("Tênis Street");
    expect(x.price).toBe("R$ 289,90");
    expect(x.old).toBe("R$ 349,90");
    expect(x.rating).toEqual({ score: "4.8", count: 124 });
    expect(x.sold).toBe(520);
    expect(x.tag).toBe("Mais vendido");
  });
  it("sem dados escritos, não inventa preço anterior nem avaliação", () => {
    const [x] = pickListItems("Produtos: Bota Urbana R$ 399,90");
    expect(x.old).toBeUndefined();
    expect(x.rating).toBeUndefined();
    expect(x.sold).toBeUndefined();
  });
});
