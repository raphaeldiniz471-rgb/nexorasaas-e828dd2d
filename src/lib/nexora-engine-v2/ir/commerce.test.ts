import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "./builder";
import { validateCommerceContract } from "./commerce";
import { adaptPromptContent } from "../universal/adapter";
import { validateIR } from "./schema";

describe("UniversalIR — contratos comerciais", () => {
  it("gera identidades distintas para produtos com o mesmo nome", () => {
    const ir = buildUniversalIR({
      prompt: "Crie uma loja virtual chamada Casa Tupi com carrinho e checkout.\nCamisa: R$ 50,00\nCamisa: R$ 70,00",
    });
    expect(ir.meta.primaryKind).toBe("commerce");
    expect(ir.commerce).toBeDefined();
    const products = ir.commerce!.products;
    expect(products.length).toBeGreaterThanOrEqual(2);
    expect(new Set(products.map(product => product.id)).size).toBe(products.length);
    expect(new Set(products.map(product => product.slug)).size).toBe(products.length);
    expect(products.map(product => product.priceCents)).toEqual(expect.arrayContaining([5000, 7000]));
    const content = adaptPromptContent("Crie uma loja virtual chamada Casa Tupi com carrinho e checkout.\nCamisa: R$ 50,00\nCamisa: R$ 70,00", ir);
    expect(content.catalog?.map(item => item.id)).toEqual(products.map(product => product.id));
  });

  it("mantém a identidade do produto independente do nome exibido", () => {
    const first = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nCamisa: R$ 50,00" });
    const renamed = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nBlusa: R$ 50,00" });
    expect(first.commerce?.products[0]?.id).toBe("product_001");
    expect(renamed.commerce?.products[0]?.id).toBe(first.commerce?.products[0]?.id);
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

  it("rejeita referências quebradas entre produtos, categorias e variações", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nTapete: R$ 190,00" });
    const contract = structuredClone(ir.commerce!);
    contract.products[0]!.categoryId = "category_inexistente";
    const checked = validateCommerceContract(contract);
    expect(checked.ok).toBe(false);
    if (!checked.ok) expect(checked.issues.join(" ")).toContain("categoria inexistente");
  });

  it("não injeta contrato comercial em site institucional", () => {
    const ir = buildUniversalIR({ prompt: "Crie um site institucional para uma clínica veterinária." });
    expect(ir.commerce).toBeUndefined();
  });
});
