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

  it("preserves sovereign product images and explicit variant records", () => {
    const prompt = "Crie uma loja virtual chamada Casa Tupi com estoque.\nCamisa: R$ 50,00\nTamanhos: P, M. Cores: Azul, Branco.";
    const ir = buildUniversalIR({ prompt });
    const contract = structuredClone(ir.commerce!);
    contract.products[0]!.image = "https://images.example.test/camisa.jpg";
    const result = compileCommerceContract(contract);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.commerce.products[0]!.image).toBe("https://images.example.test/camisa.jpg");
    expect(result.commerce.products[0]!.variantIds).toHaveLength(4);
    expect(result.commerce.variants).toHaveLength(4);
    expect(result.commerce.inventory).toHaveLength(4);
  });

  it("does not borrow image or description from an unrelated legacy catalog position", () => {
    const prompt = "Crie uma loja virtual chamada Casa Tupi.\nCamisa: R$ 50,00";
    const ir = buildUniversalIR({ prompt });
    const adapted = adaptPromptContent(prompt, ir);
    const content = {
      ...adapted,
      catalog: [{ id: "unrelated_product", title: "Outro produto", image: "https://images.example.test/unrelated.jpg", description: "Descrição não relacionada" }],
    };
    const result = compileUniversalProject({ ir, content });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const html = result.project.screens.map(screen => screen.html).join("\n");
    expect(html).not.toContain("unrelated.jpg");
    expect(html).not.toContain("Descrição não relacionada");
  });

  it("projeta categoryId e variantes em D.catalog sem remover o formato simplificado", () => {
    const prompt = "Crie uma loja virtual chamada Casa Tupi com estoque.\nCamisa: R$ 50,00\nTamanhos: P, M. Cores: Azul, Branco.";
    const ir = buildUniversalIR({ prompt });
    ir.commerce!.categories = [
      { id: "category_root", slug: "roupas", name: "Roupas", parentId: null },
      { id: "category_child", slug: "camisas", name: "Camisas", parentId: "category_root" },
    ];
    ir.commerce!.products[0]!.categoryId = "category_child";

    const result = compileUniversalProject({ ir, runtime: { projectKey: "casa-tupi" } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const html = result.project.screens[0]!.html;
    const raw = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
    expect(raw).toBeTruthy();
    const manifest = JSON.parse(raw!) as {
      data?: {
        commerce?: { categories: Array<{ id: string; parentId: string | null }> };
        catalog?: Array<{ id: string; title: string; cents: number | null; categoryId: string | null; variantIds: string[]; variants: Array<{ id: string }> }>;
      };
    };
    expect(manifest.data!.commerce!.categories).toEqual([
      { id: "category_root", slug: "roupas", name: "Roupas", parentId: null },
      { id: "category_child", slug: "camisas", name: "Camisas", parentId: "category_root" },
    ]);
    const product = manifest.data!.catalog![0]!;
    expect(product).toMatchObject({
      id: ir.commerce!.products[0]!.id,
      title: "Camisa",
      cents: 5000,
      categoryId: "category_child",
    });
    expect(product.variantIds).toHaveLength(4);
    expect(product.variants.map(variant => variant.id)).toEqual(ir.commerce!.products[0]!.variantIds);
  });

  it("compiles only explicitly declared PAC, SEDEX and free-shipping rules", () => {
    const prompt = "Crie uma loja virtual Casa Tupi com frete via PAC e SEDEX ou frete grátis acima de R$ 200.";
    const ir = buildUniversalIR({ prompt });
    const result = compileCommerceContract(ir.commerce!);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.commerce.shipping.methods).toEqual([
      { id: "pac", label: "PAC", feeCents: null },
      { id: "sedex", label: "SEDEX", feeCents: null },
      { id: "free", label: "Frete grátis", feeCents: 0 },
    ]);
    expect(result.commerce.shipping.freeShippingThresholdCents).toBe(20000);
    expect(result.commerce.shipping.calculationAuthority).toBe("server");
  });

  it("compiles an empty safe shipping method list when none is declared", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi com catálogo e carrinho." });
    const result = compileCommerceContract(ir.commerce!);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.commerce.shipping.methods).toEqual([]);
    expect(result.commerce.shipping.freeShippingThresholdCents).toBeNull();
    expect(result.commerce.shipping.calculationAuthority).toBe("server");
  });

  it("compiles explicitly declared percentage and fixed coupons without changing financial units", () => {
    const percentageIR = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi. Cupom PRIMEIRACOMPRA dá 10% de desconto para compras acima de R$ 100, teto de R$ 30." });
    const percentage = compileCommerceContract(percentageIR.commerce!);
    expect(percentage.ok).toBe(true);
    if (!percentage.ok) return;
    expect(percentage.commerce.coupons).toEqual([{
      code: "PRIMEIRACOMPRA",
      kind: "percentage",
      value: 10,
      minimumOrderCents: 10000,
      maximumDiscountCents: 3000,
      usageLimit: null,
    }]);

    const fixedIR = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi. Cupom BEMVINDO20 com R$ 20 de desconto." });
    const fixed = compileCommerceContract(fixedIR.commerce!);
    expect(fixed.ok).toBe(true);
    if (!fixed.ok) return;
    expect(fixed.commerce.coupons[0]).toMatchObject({ code: "BEMVINDO20", kind: "fixed", value: 2000 });
  });

  it("compiles an empty coupon list when the prompt declares no coupons", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Casa Tupi com catálogo e carrinho." });
    const result = compileCommerceContract(ir.commerce!);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.commerce.coupons).toEqual([]);
  });

  it("rejects unit prices above the worst-case cart safe-integer ceiling", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi.\nTapete: R$ 190,00" });
    const contract = structuredClone(ir.commerce!);
    contract.products[0]!.priceCents = MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS + 1;
    const result = compileCommerceContract(contract);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.join(" ")).toContain("limite numérico seguro");
  });

  it("derives financial limits from the validated cart contract", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual chamada Casa Tupi com carrinho e checkout.\nTapete: R$ 190,00" });
    const contract = structuredClone(ir.commerce!);
    contract.cart.maxLines = 60;
    contract.cart.maxQuantityPerLine = 2;
    contract.products[0]!.priceCents = 19000;

    const result = compileCommerceContract(contract);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.commerce.financialLimits.maxCartLines).toBe(contract.cart.maxLines);
    expect(result.commerce.financialLimits.maxQuantityPerLine).toBe(contract.cart.maxQuantityPerLine);
    expect(result.commerce.financialLimits.worstCaseCartTotalCents).toBe(60 * 2 * 19000);
    expect(result.commerce.cart.totalsAuthority).toBe("server");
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
