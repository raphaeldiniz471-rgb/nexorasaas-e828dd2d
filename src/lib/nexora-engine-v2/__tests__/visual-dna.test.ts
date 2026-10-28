import { describe, it, expect } from "vitest";
import { visualDna } from "../visual-dna";
import { buildModularSpec, renderModularApp } from "../app-modular";

const P = "Crie um aplicativo de academia com treino, hidratação e metas.";

describe("DNA visual", () => {
  it("é determinístico para a mesma marca e prompt", () => {
    expect(visualDna("Iron Forge", P).signature).toBe(visualDna("Iron Forge", P).signature);
  });
  it("duas academias com o mesmo prompt têm DNA diferente", () => {
    expect(visualDna("Iron Forge", P).signature).not.toBe(visualDna("Titan Fitness", P).signature);
  });
  it("50 academias com o mesmo prompt não repetem a combinação", () => {
    const names = Array.from({ length: 50 }, (_, i) => `Academia ${["Alfa", "Beta", "Gama", "Delta", "Ômega"][i % 5]} ${i}`);
    const sigs = new Set(names.map((n) => visualDna(n, P).signature));
    expect(sigs.size).toBe(50);
  });
  it("cor citada no prompt continua mandando no destaque", () => {
    expect(buildModularSpec(P + " Cor vermelha.", "Iron Forge", "").color).toBe("#e5484d");
  });
  it("app gerado aplica fonte e assinatura do DNA e mantém a barra inferior", () => {
    const html = renderModularApp(buildModularSpec(P, "Iron Forge", ""));
    const d = visualDna("Iron Forge", P);
    expect(html).toContain(`data-dna="${d.signature}"`);
    expect(html).toContain(d.font.family);
    expect(html).toContain('id="m-nav"');
  });
});
