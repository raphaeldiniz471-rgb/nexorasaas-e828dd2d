import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "./builder";
import { validateCommerceContract } from "./commerce";
import { adaptPromptContent } from "../universal/adapter";
import { validateIR } from "./schema";

describe("UniversalIR — contratos comerciais", () => {
  it("gera identidades distintas e sequenciais para produtos com nomes diferentes", () => {
    const prompt = "Crie uma loja virtual chamada Casa Tupi com carrinho e checkout.\nCamisa Azul: R$ 50,00\nCamisa Branca: R$ 70,00";
    const ir = buildUniversalIR({ prompt });
    expect(ir.meta.primaryKind).toBe("commerce");
    expect(ir.commerce).toBeDefined();
    const products = ir.commerce!.products;
    expect(products.length).toBeGreaterThanOrEqual(2);
    expect(products.map(product => product.id)).toEqual(["product_001", "product_002"]);
    expect(new Set(products.map(product => product.slug)).size).toBe(products.length);
    expect(products.map(product => product.priceCents)).toEqual(expect.arrayContaining([5000, 7000]));
    const content = adaptPromptContent(prompt, ir);
    expect(content.catalog).toBeUndefined();
  });

  it("mantém a identidade do produto independente do nome exibido", () => {
    const first = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nCamisa: R$ 50,00" });
    const renamed = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nBlusa: R$ 50,00" });
    expect(first.commerce?.products[0]?.id).toBe("product_001");
    expect(renamed.commerce?.products[0]?.id).toBe(first.commerce?.products[0]?.id);
  });

  it("extrai somente atributos de variantes explicitamente declarados e cria inventário por variante", () => {
    const prompt = "Crie uma loja virtual chamada Casa Tupi com estoque.\nCamisa: R$ 50,00\nTamanhos: P, M\nCores: Azul, Branco";
    const ir = buildUniversalIR({ prompt });
    const product = ir.commerce!.products[0]!;
    expect(product.variantIds).toHaveLength(4);
    expect(ir.commerce!.variants).toHaveLength(4);
    expect(ir.commerce!.variants).toEqual(expect.arrayContaining([
      expect.objectContaining({ productId: product.id, attributes: { Tamanho: "P", Cor: "Azul" }, sku: null, priceCents: null }),
      expect.objectContaining({ productId: product.id, attributes: { Tamanho: "M", Cor: "Branco" }, sku: null, priceCents: null }),
    ]));
    expect(ir.commerce!.inventory).toHaveLength(4);
    expect(ir.commerce!.inventory.every(stock => stock.variantId !== null && stock.initialQuantity === null)).toBe(true);
    expect(validateIR(ir).ok).toBe(true);
  });

  it("bloqueia carrinho de visitante quando o prompt exige login obrigatório", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi com login obrigatório para comprar." });
    expect(ir.commerce?.cart.guestAllowed).toBe(false);
    expect(ir.commerce?.cart.maxLines).toBe(60);
    expect(ir.commerce?.cart.totalsAuthority).toBe("server");
  });

  it("permite carrinho de visitante em loja comum sem exigência de login", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi com carrinho e checkout." });
    expect(ir.commerce?.cart.guestAllowed).toBe(true);
    expect(ir.commerce?.cart.maxLines).toBe(60);
    expect(ir.commerce?.cart.totalsAuthority).toBe("server");
  });

  it("mapeia carrinho e pedido para autoridade do servidor", () => {
    const ir = buildUniversalIR({
      prompt: "Crie uma loja virtual chamada Casa Tupi com carrinho, checkout, frete, estoque e cupons.\nTapete: R$ 190,00",
    });
    expect(ir.commerce?.capabilities).toEqual({ catalog: true, cart: true, inventory: true, shipping: true, payment: true, coupons: true });
    expect(ir.commerce?.cart.totalsAuthority).toBe("server");
    expect(ir.commerce?.order.priceAuthority).toBe("server");
    expect(ir.commerce?.order.idStrategy).toBe("server_generated");
    expect(ir.commerce?.shipping.calculationAuthority).toBe("server");
    expect(ir.capabilities.resolved).toEqual(expect.arrayContaining([
      "commerce.catalog", "commerce.cart", "commerce.shipping", "commerce.payment",
      "commerce.inventory", "commerce.coupons",
    ]));
    expect(validateIR(ir).ok).toBe(true);
  });

  it("extrai PAC, SEDEX e limite de frete grátis sem simular integração", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi com frete via PAC e SEDEX ou frete grátis acima de R$ 200." });
    expect(ir.commerce?.shipping.methods).toEqual([
      { id: "pac", label: "PAC", feeCents: null },
      { id: "sedex", label: "SEDEX", feeCents: null },
      { id: "free", label: "Frete grátis", feeCents: 0 },
    ]);
    expect(ir.commerce?.shipping.freeShippingThresholdCents).toBe(20000);
    expect(ir.commerce?.shipping.calculationAuthority).toBe("server");
    expect(validateIR(ir).ok).toBe(true);
  });

  it("não inventa métodos ou regras de frete quando o prompt não os declara", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi com catálogo e carrinho." });
    expect(ir.commerce?.shipping.methods).toEqual([]);
    expect(ir.commerce?.shipping.freeShippingThresholdCents).toBeNull();
    expect(ir.commerce?.shipping.fixedFeeCents).toBeNull();
    expect(ir.commerce?.shipping.calculationAuthority).toBe("server");
  });

  it("extrai cupom percentual, pedido mínimo e teto apenas quando declarados", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi. Cupom PRIMEIRACOMPRA dá 10% de desconto para compras acima de R$ 100, teto de R$ 30 e limite de 100 usos." });
    expect(ir.commerce?.coupons).toEqual([{
      code: "PRIMEIRACOMPRA",
      kind: "percentage",
      value: 10,
      minimumOrderCents: 10000,
      maximumDiscountCents: 3000,
      usageLimit: null,
    }]);
    expect(validateCommerceContract(ir.commerce!).ok).toBe(true);
  });

  it("extrai cupom de valor fixo convertido para centavos", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi. Cupom BEMVINDO20 com R$ 20 de desconto." });
    expect(ir.commerce?.coupons).toEqual([{
      code: "BEMVINDO20",
      kind: "fixed",
      value: 2000,
      minimumOrderCents: null,
      maximumDiscountCents: null,
      usageLimit: null,
    }]);
    expect(validateCommerceContract(ir.commerce!).ok).toBe(true);
  });

  it("mantém cupons vazios quando o prompt não declara nenhum código", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi com catálogo e carrinho." });
    expect(ir.commerce?.coupons).toEqual([]);
  });

  it("sanitiza códigos e valida unicidade e limites dos cupons", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi. Cupom primeira-compra dá 10% de desconto." });
    expect(ir.commerce?.coupons[0]?.code).toBe("PRIMEIRACOMPRA");
    const contract = structuredClone(ir.commerce!);
    contract.coupons.push({ ...contract.coupons[0]!, code: "PRIMEIRACOMPRA", value: 101 });
    expect(validateCommerceContract(contract).ok).toBe(false);
  });

  it("rejeita referências quebradas entre produtos, categorias e variações", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nTapete: R$ 190,00" });
    const contract = structuredClone(ir.commerce!);
    contract.products[0]!.categoryId = "category_inexistente";
    const checked = validateCommerceContract(contract);
    expect(checked.ok).toBe(false);
    if (!checked.ok) expect(checked.issues.join(" ")).toContain("categoria inexistente");
  });

  it("preserva a hierarquia declarada e rejeita categorias órfãs ou ciclos", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nTapete: R$ 190,00" });
    const contract = structuredClone(ir.commerce!);
    contract.categories = [
      { id: "category_root", slug: "roupas", name: "Roupas", parentId: null },
      { id: "category_child", slug: "camisas", name: "Camisas", parentId: "category_root" },
    ];
    contract.products[0]!.categoryId = "category_child";
    expect(validateCommerceContract(contract)).toMatchObject({ ok: true });

    contract.categories[1]!.parentId = "category_missing";
    const orphan = validateCommerceContract(contract);
    expect(orphan.ok).toBe(false);
    if (!orphan.ok) expect(orphan.issues.join(" ")).toContain("categoria pai inexistente");

    contract.categories[1]!.parentId = "category_root";
    contract.categories[0]!.parentId = "category_child";
    const cyclic = validateCommerceContract(contract);
    expect(cyclic.ok).toBe(false);
    if (!cyclic.ok) expect(cyclic.issues.join(" ")).toContain("ciclo na hierarquia");
  });

  it("não injeta contrato comercial em site institucional", () => {
    const ir = buildUniversalIR({ prompt: "Crie um site institucional para uma clínica veterinária." });
    expect(ir.commerce).toBeUndefined();
  });
});
