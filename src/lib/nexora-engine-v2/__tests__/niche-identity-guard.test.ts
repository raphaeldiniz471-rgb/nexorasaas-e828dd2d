import { describe, it, expect } from "vitest";
import { nicheOf, nicheVocab, photoAngle, photoSubject } from "../niche-vocab";
import { fallbackBlueprint, renderBlueprintApp } from "../app-blueprint";

const FARMA = `Aplicativo de delivery da farmácia "FarmaVida Express" com painel do dono.
Medicamentos:
Dipirona 500mg R$ 9,90
Paracetamol 750mg R$ 12,50
Suplementos:
Ômega 3 1000mg 60 cápsulas R$ 42,00
Vitamina C 1g R$ 18,90`;
const BURGER = `Aplicativo de delivery da hamburgueria "Burger Vault" com rastreio.
X-Bacon R$ 32,00
X-Salada R$ 28,00`;

describe("identidade por nicho", () => {
  it("farmácia nunca recebe ângulo de roupa/cabide", () => {
    expect(nicheOf(FARMA)).toBe("pharmacy");
    for (let i = 0; i < 12; i++) expect(photoAngle(FARMA, i)).not.toMatch(/hanger|fabric|folded|stitching|mannequin/i);
    expect(photoSubject(FARMA)).toMatch(/never clothing/);
  });
  it("só moda usa cabide", () => {
    const moda = "Loja de roupas streetwear com camisetas";
    expect(Array.from({ length: 6 }, (_, i) => photoAngle(moda, i)).some((a) => /hanger/.test(a))).toBe(true);
    for (const p of [BURGER, "pet shop ração", "floricultura flores", "distribuidora de bebidas"])
      for (let i = 0; i < 8; i++) expect(photoAngle(p, i)).not.toMatch(/hanger|fabric/i);
  });
  it("app de farmácia não mostra termos de lanchonete", () => {
    const bp = fallbackBlueprint(FARMA)!;
    const h = renderBlueprintApp(bp, { prompt: FARMA });
    const ui = h.replace(/<script[\s\S]*?<\/script>/g, "");
    expect(ui).not.toMatch(/Cardápio|cardápio|🍔|Sacola/);
    expect(ui).toContain("Buscar medicamentos");
    expect(ui).toContain("Cesta");
    expect(h).not.toContain("🍽️");
  });
  it("hamburgueria mantém cardápio e sacola", () => {
    const v = nicheVocab(BURGER);
    expect(v.menuLabel).toBe("Cardápio");
    expect(v.bagLabel).toBe("Sacola");
    const h = renderBlueprintApp(fallbackBlueprint(BURGER)!, { prompt: BURGER });
    expect(h).toContain("Buscar no cardápio");
    expect(fallbackBlueprint(BURGER)!.trackingSteps).toContain("Na cozinha");
  });
  it("farmácia com rastreio separa, não cozinha", () => {
    expect(fallbackBlueprint(FARMA + "\nrastreio do pedido")!.trackingSteps).toContain("Em separação");
  });
});
