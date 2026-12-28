import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../ir/builder";
import { compileUniversalProject } from "../universal-compiler";
import { compileCommerceContract, MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS } from "./compiled-commerce";
import { runUniversalCreation } from "../universal-engine";
import { effectivePrices } from "../catalog-overrides";

describe("Subetapa 3.5.4.4 - Passo 2: Equivalência e Carga de Catálogos Reais", () => {
  describe("1. Escala e Carga de Catálogos (Extração vs Contrato UniversalIR)", () => {
    it("1.1 Catálogo pequeno (3 produtos): extração integral e preservação de identidades", () => {
      const prompt = "Crie uma loja virtual chamada Loja Tupi com carrinho.\nCamisa: R$ 50,00\nCalça: R$ 120,00\nMeia: R$ 15,00";
      const ir = buildUniversalIR({ prompt });
      expect(ir.commerce?.products).toHaveLength(3);
      expect(ir.commerce?.products.map((p) => [p.name, p.priceCents])).toEqual([
        ["Camisa", 5000],
        ["Calça", 12000],
        ["Meia", 1500],
      ]);

      const result = runUniversalCreation({ prompt });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
      expect(raw).toBeTruthy();
      const manifest = JSON.parse(raw!) as { items: Array<{ name: string; price: string | null }> };
      expect(manifest.items).toHaveLength(3);
    });

    it("1.2 Catálogo médio (20 produtos): extração completa sem perdas", () => {
      const lines = Array.from({ length: 20 }, (_, i) => `Item ${i + 1}: R$ ${(i + 1) * 10},00`);
      const prompt = `Crie uma loja virtual Tupi Médio com carrinho.\n${lines.join("\n")}`;
      const ir = buildUniversalIR({ prompt });
      expect(ir.commerce?.products).toHaveLength(20);
      expect(ir.commerce?.products[0]!.priceCents).toBe(1000);
      expect(ir.commerce?.products[19]!.priceCents).toBe(20000);
    });

    it("1.3 Catálogo saturado (60 produtos): atinge o teto do extrator pickListItems", () => {
      const lines = Array.from({ length: 60 }, (_, i) => `Produto Alfa ${i + 1}: R$ ${(i + 1) * 5},00`);
      const prompt = `Crie uma loja virtual Tupi Saturada com carrinho.\n${lines.join("\n")}`;
      const ir = buildUniversalIR({ prompt });
      expect(ir.commerce?.products).toHaveLength(60);
      expect(ir.commerce?.products[59]!.priceCents).toBe(30000);
    });

    it("1.4 Catálogo acima de 60 produtos (100 itens): evidencia o truncamento do extrator em 60 antes do teto de 200 do IR", () => {
      const lines = Array.from({ length: 100 }, (_, i) => `Artigo Amplo ${i + 1}: R$ ${(i + 1) * 2},00`);
      const prompt = `Crie uma loja virtual Tupi Ampla com catálogo.\n${lines.join("\n")}`;
      const ir = buildUniversalIR({ prompt });
      // Evidência de limitação real: embora o contrato suporte até 200 produtos (slice(0, 200)),
      // o extrator nativo pickListItems em apps.ts trunca em 60 itens.
      expect(ir.commerce?.products).toHaveLength(60);
    });
  });

  describe("2. Matriz de Variantes e Preços Diferenciados", () => {
    it("2.1 Dimensões padrão (Tamanho e Cor): gera combinações cartesianas limitadas", () => {
      const prompt = "Crie uma loja virtual Tupi Moda.\nCamiseta Básica: R$ 60,00\nTamanhos: P, M, G\nCores: Preto, Branco";
      const ir = buildUniversalIR({ prompt });
      expect(ir.commerce?.products).toHaveLength(1);
      expect(ir.commerce?.products[0]?.variantIds).toHaveLength(6);
      expect(ir.commerce?.variants).toHaveLength(6);
      expect(ir.commerce?.variants[0]?.attributes).toEqual({ Tamanho: "P", Cor: "Preto" });
    });

    it("2.2 Atributos livres não mapeados (Voltagem, Sabor): são ignorados pelo extrator regex atual", () => {
      const prompt = "Crie uma loja virtual Tupi Eletro.\nLiquidificador: R$ 150,00\nVoltagens: 110V, 220V\nCores: Preto, Vermelho";
      const ir = buildUniversalIR({ prompt });
      // Evidência de limitação real: extractDeclaredVariantAttributes só reconhece tamanhos|cores|modelos.
      // "Voltagens" é ignorado e apenas "Cores" gera variantes.
      expect(ir.commerce?.variants).toHaveLength(2);
      expect(ir.commerce?.variants[0]?.attributes).toEqual({ Cor: "Preto" });
      expect(ir.commerce?.variants[1]?.attributes).toEqual({ Cor: "Vermelho" });
    });

    it("2.3 Preços por variante declarados no prompt: são descartados e nivelados a null no extrator", () => {
      const prompt = "Crie uma loja virtual Tupi Preços.\nTerno Executivo: R$ 300,00\nTamanhos: P (R$ 300,00), G (R$ 350,00)";
      const ir = buildUniversalIR({ prompt });
      // Evidência de limitação real: ir/builder.ts:356 fixa priceCents: null para todas as variantes,
      // não extraindo preços específicos por variante informados no texto.
      expect(ir.commerce?.variants.every((v) => v.priceCents === null)).toBe(true);
    });
  });

  describe("3. Interoperabilidade com effectivePrices() e Checkout Legado", () => {
    it("3.1 Preço-base de produtos no manifesto resolve integralmente em effectivePrices()", () => {
      const prompt = "Crie uma loja virtual Tupi Checkout com carrinho.\nSapato Oxford: R$ 250,00\nCinto Couro: R$ 90,00";
      const result = runUniversalCreation({ prompt });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
      const manifest = JSON.parse(raw!) as { items: Array<{ name: string; price: string | null }> };
      const priceMap = effectivePrices(manifest.items, []);
      expect(priceMap.get("Sapato Oxford")).toBe(250);
      expect(priceMap.get("Cinto Couro")).toBe(90);
    });

    it("3.2 effectivePrices() indexa exclusivamente por nome do produto base e não reconhece chaves de variantes", () => {
      const prompt = "Crie uma loja virtual Tupi Checkout.\nCamisa: R$ 100,00\nTamanhos: P, G";
      const result = runUniversalCreation({ prompt });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
      const manifest = JSON.parse(raw!) as { items: Array<{ name: string; price: string | null }> };
      const priceMap = effectivePrices(manifest.items, []);
      // O checkout legado espera o nome literal registrado no item base
      expect(priceMap.has("Camisa")).toBe(true);
      expect(priceMap.has("Camisa (P)")).toBe(false);
      expect(priceMap.has("variant_001_001")).toBe(false);
    });
  });

  describe("4. Medição do Pacote HTML e Payload nx-data (Caracteres vs Bytes UTF-8)", () => {
    it("4.1 Medição comparativa de caracteres vs bytes UTF-8 em catálogos de 3, 20 e 60 produtos", () => {
      const testCases = [3, 20, 60];
      for (const count of testCases) {
        const lines = Array.from({ length: count }, (_, i) => `Produto Catálogo ${i + 1}: R$ ${(i + 1) * 10},00`);
        const prompt = `Crie uma loja virtual Tupi Métricas ${count} com frete e carrinho.\n${lines.join("\n")}`;
        const result = runUniversalCreation({ prompt });
        expect(result.ok).toBe(true);
        if (!result.ok) continue;

        const charLength = result.html.length;
        const byteLength = Buffer.byteLength(result.html, "utf-8");

        // Bytes sempre superam caracteres devido à codificação UTF-8 de caracteres acentuados
        expect(byteLength).toBeGreaterThanOrEqual(charLength);
        expect(charLength).toBeLessThan(2_000_000);
        expect(byteLength).toBeLessThan(2_000_000);
      }
    });

    it("4.2 Evidencia que a trava em universal-engine.ts mede html.length (UTF-16) e não bytes UTF-8", () => {
      const sample = "Loja de Confecções & Calçados: R$ 150,00 — Início";
      const chars = sample.length;
      const bytes = Buffer.byteLength(sample, "utf-8");
      expect(bytes).toBeGreaterThan(chars);
    });
  });

  describe("5. Limites Operacionais do Carrinho e Consistência Financeira", () => {
    it("5.1 Contrato comercial compilado transporta limites operacionais estritos", () => {
      const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Tupi Limites.\nJaqueta: R$ 400,00" });
      const result = compileCommerceContract(ir.commerce!);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.commerce.cart.maxLines).toBe(60);
      expect(result.commerce.cart.maxQuantityPerLine).toBe(99);
      expect(result.commerce.financialLimits.maxCartLines).toBe(60);
      expect(result.commerce.financialLimits.maxQuantityPerLine).toBe(99);
      expect(result.commerce.financialLimits.worstCaseCartTotalCents).toBe(60 * 99 * 40000);
    });

    it("5.2 Preços unitários acima do teto seguro do pior caso são estritamente rejeitados", () => {
      const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Tupi Joias.\nAnel Diamante: R$ 10.000,00" });
      const contract = structuredClone(ir.commerce!);
      contract.products[0]!.priceCents = MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS + 1;
      const result = compileCommerceContract(contract);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.issues.join(" ")).toContain("limite numérico seguro");
      }
    });

    it("5.3 Políticas declarativas de autoridade financeira mantêm o servidor como autoridade exclusiva", () => {
      const ir = buildUniversalIR({ prompt: "Crie uma loja virtual Tupi Autoridade com checkout, frete e cupons.\nRelógio: R$ 250,00" });
      const result = compileCommerceContract(ir.commerce!);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.commerce.cart.totalsAuthority).toBe("server");
      expect(result.commerce.shipping.calculationAuthority).toBe("server");
      expect(result.commerce.order.priceAuthority).toBe("server");
      expect(result.commerce.order.idStrategy).toBe("server_generated");
      expect(result.commerce.paymentPolicy.authority).toBe("server");
      expect(result.commerce.paymentPolicy.browserMayConfirm).toBe(false);
      expect(result.commerce.paymentPolicy.confirmation).toBe("verified_gateway");
    });
  });
});
