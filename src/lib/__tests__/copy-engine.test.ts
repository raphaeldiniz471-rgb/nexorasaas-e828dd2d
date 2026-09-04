import { describe, expect, it } from "vitest";
import { buildCopyPack, copyCombinations, extractPromptSignals } from "../copy-engine.server";

describe("copy engine V44", () => {
  it("gera copy diferente para cada criação, mesmo sem contexto no prompt", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      const pack = buildCopyPack({ niche: "barbearia", brand: "Vértice", prompt: "site de barbearia", seed: String(i) });
      seen.add(`${pack.eyebrow}|${pack.lead}|${pack.story}|${pack.ctaTitle}`);
    }
    expect(seen.size).toBe(200);
  });

  it("é determinístico para a mesma semente", () => {
    const a = buildCopyPack({ niche: "pet", brand: "AuAu", prompt: "site de petshop", seed: "s1" });
    const b = buildCopyPack({ niche: "pet", brand: "AuAu", prompt: "site de petshop", seed: "s1" });
    expect(a).toEqual(b);
  });

  it("o prompt vence o léxico quando traz contexto", () => {
    const pack = buildCopyPack({
      niche: "pet",
      brand: "AuAu",
      prompt: "Site para tutores de cães idosos. Serviços: banho, tosa, taxi dog. Diferencial: manejo sem contenção, atendimento domiciliar",
      seed: "x",
    });
    expect(pack.services.map((s) => s.h)).toEqual(["Banho", "Tosa", "Taxi dog"]);
    expect(pack.lead.toLowerCase()).toContain("tutores de cães idosos");
    expect(pack.benefits.some((b) => /manejo|domiciliar/i.test(`${b.h} ${b.p}`))).toBe(true);
  });

  it("não repete cidade e não deixa título terminando em preposição", () => {
    const pack = buildCopyPack({ niche: "barbearia", brand: "Nobre", prompt: "barbearia em Campinas para homens ocupados em Campinas", seed: "c" });
    expect((pack.lead.match(/campinas/gi) ?? []).length).toBeLessThanOrEqual(1);
    for (const benefit of pack.benefits) expect(benefit.h).not.toMatch(/\s(de|da|do|com|para|em|a|o|cada|sobre)$/i);
  });

  it("oferece milhares de combinações por nicho", () => {
    for (const niche of ["barbearia", "pet", "clinica", "floricultura"]) {
      expect(copyCombinations(niche)).toBeGreaterThan(100000);
    }
  });

  it("extrai sinais do prompt e mede a riqueza de contexto", () => {
    expect(extractPromptSignals("faz um site").richness).toBeLessThan(0.3);
    expect(extractPromptSignals("Barbearia em Curitiba para executivos. Serviços: corte, barba, sobrancelha").richness).toBeGreaterThan(0.3);
  });
});
