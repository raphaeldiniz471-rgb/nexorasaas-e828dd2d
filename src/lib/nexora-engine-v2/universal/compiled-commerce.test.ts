import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../ir/builder";
import { adaptPromptContent } from "./adapter";
import { compileUniversalProject } from "../universal-compiler";
import { compileCommerceContract, MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS } from "./compiled-commerce";

describe("CompiledCommerceContract", () => {
  it("compiles products from CommerceContract and preserves all declared identities", () => {
    const prompt = "Crie uma loja virtual chamada Casa Tupi com carrinho e checkout.\nCamisa Azul: R$ 50,00\nCamisa Branca: R$ 70,00";
    const ir = buildUniversalIR({ prompt });
    const adapted = adaptPromptContent(prompt, ir);
    expect(adapted.catalog).toBeUndefined();

    const result = compileUniversalProject({ ir, content: adapted });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.commerce?.products.map(product => product.id)).toEqual(["product_001", "product_002"]);
    expect(result.project.commerce?.products.map(product => product.slug)).toEqual(["product_001", "product_002"]);
    expect(result.project.commerce?.products.map(product => product.priceCents)).toEqual([5000, 7000]);
    expect(result.project.commerce?.categories).toEqual(ir.commerce?.categories);
    expect(result.project.commerce?.store).toEqual(ir.commerce?.store);
  });

  it("rejects unit prices above the worst-case cart safe-integer ceiling", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nTapete: R$ 190,00" });
    const contract = structuredClone(ir.commerce!);
    contract.products[0]!.priceCents = MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS + 1;
    const result = compileCommerceContract(contract);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.join(" ")).toContain("limite numérico seguro");
  });

  it("carries declarative server-only cart, shipping, order and payment policies", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi com carrinho, checkout, frete, estoque e cupons.\nTapete: R$ 190,00" });
    const result = compileCommerceContract(ir.commerce!);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.commerce.cart.maxLines).toBe(ir.commerce?.cart.maxLines);
    expect(result.commerce.cart.maxQuantityPerLine).toBe(99);
    expect(result.commerce.cart.totalsAuthority).toBe("server");
    expect(result.commerce.shipping.calculationAuthority).toBe("server");
    expect(result.commerce.order.priceAuthority).toBe("server");
    expect(result.commerce.order.idStrategy).toBe("server_generated");
    expect(result.commerce.paymentPolicy).toEqual({
      confirmation: "verified_gateway",
      authority: "server",
      browserMayConfirm: false,
    });
  });
});
