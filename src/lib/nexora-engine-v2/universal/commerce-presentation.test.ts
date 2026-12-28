import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../ir/builder";
import { compileCommerceContract } from "./compiled-commerce";
import { readCommercePresentation } from "./commerce-presentation";

function compilePrompt(prompt: string) {
  const ir = buildUniversalIR({ prompt });
  if (!ir.commerce) throw new Error("Fixture não gerou contrato comercial.");
  const result = compileCommerceContract(ir.commerce);
  if (!result.ok) throw new Error(result.issues.join("; "));
  return result.commerce;
}

describe("readCommercePresentation", () => {
  it("projeta produtos simples sem variantes e preserva os dados declarados", () => {
    const commerce = compilePrompt(
      "Crie uma loja virtual Casa Tupi com catálogo e carrinho.\nCamisa: R$ 50,00",
    );

    const presentation = readCommercePresentation({ commerce });

    expect(presentation).not.toBeNull();
    expect(presentation!.products).toHaveLength(1);
    expect(presentation!.products[0]).toMatchObject({
      id: commerce.products[0]!.id,
      title: "Camisa",
      priceCents: 5000,
      variants: [],
    });
  });

  it("associa variantes multi-atributo reais ao produto sem alterar SKU, atributos ou preço", () => {
    const commerce = structuredClone(compilePrompt(
      "Crie uma loja virtual Casa Tupi com catálogo e carrinho.\nCamisa: R$ 50,00",
    ));
    const product = commerce.products[0]!;
    product.variantIds = ["camisa_p_azul", "camisa_m_branca"];
    commerce.variants = [
      {
        id: "camisa_p_azul",
        productId: product.id,
        sku: "CAM-P-AZ",
        attributes: { tamanho: "P", cor: "Azul" },
        priceCents: 5500,
      },
      {
        id: "camisa_m_branca",
        productId: product.id,
        sku: "CAM-M-BR",
        attributes: { tamanho: "M", cor: "Branco" },
        priceCents: null,
      },
    ];

    const presentation = readCommercePresentation({ commerce });

    expect(presentation!.products[0]!.variants).toEqual([
      {
        id: "camisa_p_azul",
        sku: "CAM-P-AZ",
        attributes: { tamanho: "P", cor: "Azul" },
        priceCents: 5500,
      },
      {
        id: "camisa_m_branca",
        sku: "CAM-M-BR",
        attributes: { tamanho: "M", cor: "Branco" },
        priceCents: null,
      },
    ]);
  });

  it("preserva a hierarquia de categorias e agrupa produtos sem categoria em categoria neutra", () => {
    const commerce = structuredClone(compilePrompt(
      "Crie uma loja virtual Casa Tupi com catálogo e carrinho.\nCamisa: R$ 50,00\nCaneca: R$ 30,00",
    ));
    commerce.categories = [
      { id: "category_root", slug: "roupas", name: "Roupas", parentId: null },
      { id: "category_child", slug: "camisas", name: "Camisas", parentId: "category_root" },
    ];
    commerce.products[0]!.categoryId = "category_child";
    commerce.products[1]!.categoryId = null;

    const presentation = readCommercePresentation({ commerce });

    expect(presentation!.categories.slice(0, 2)).toEqual([
      {
        id: "category_root",
        slug: "roupas",
        name: "Roupas",
        parentId: null,
        productIds: [],
        isUncategorized: false,
      },
      {
        id: "category_child",
        slug: "camisas",
        name: "Camisas",
        parentId: "category_root",
        productIds: [commerce.products[0]!.id],
        isUncategorized: false,
      },
    ]);
    expect(presentation!.uncategorizedCategoryId).toBeTruthy();
    expect(presentation!.categories[2]).toMatchObject({
      id: presentation!.uncategorizedCategoryId,
      name: "Sem categoria",
      parentId: null,
      productIds: [commerce.products[1]!.id],
      isUncategorized: true,
    });
    expect(presentation!.products[1]!.isUncategorized).toBe(true);
    expect(presentation!.products[1]!.categoryId).toBe(presentation!.uncategorizedCategoryId);
  });

  it("não inventa preços nem atributos ausentes e não altera o contrato de origem", () => {
    const commerce = structuredClone(compilePrompt(
      "Crie uma loja virtual Casa Tupi com catálogo e carrinho.\nCamisa: R$ 50,00",
    ));
    const product = commerce.products[0]!;
    product.priceCents = null;
    product.variantIds = ["camisa_sem_preco"];
    commerce.variants = [{
      id: "camisa_sem_preco",
      productId: product.id,
      sku: null,
      attributes: { tamanho: "M" },
      priceCents: null,
    }];
    const before = JSON.stringify(commerce);

    const presentation = readCommercePresentation({ commerce });

    expect(presentation!.products[0]!.priceCents).toBeNull();
    expect(presentation!.products[0]!.variants[0]).toEqual({
      id: "camisa_sem_preco",
      sku: null,
      attributes: { tamanho: "M" },
      priceCents: null,
    });
    expect(presentation!.products[0]!.variants[0]!.attributes).not.toHaveProperty("cor");
    expect(JSON.stringify(commerce)).toBe(before);
    expect(presentation!.products[0]!.variants[0]!.attributes).not.toBe(commerce.variants[0]!.attributes);
  });

  it("retorna null quando não existe contrato compilado", () => {
    expect(readCommercePresentation({})).toBeNull();
    expect(readCommercePresentation({ commerce: null })).toBeNull();
  });
});
