import { describe, it, expect } from "vitest";
import { extractFeatures } from "./app-modular";
describe("extractFeatures frases soltas", () => {
  it("lê treino com exercícios e itens sem 'deve ter'", () => {
    const f = extractFeatures(`Crie um aplicativo para a academia "Titan Fitness". Treino de peito: supino reto, crucifixo, flexão, crossover. Registro de dor, hidratação, metas e evolução semanal.`);
    const t = f.find((x) => x.name === "Treino de peito");
    expect(t?.k).toBe("session");
    expect(t?.detail).toContain("crucifixo");
    expect(f.map((x) => x.k)).toEqual(expect.arrayContaining(["scale", "water"]));
  });
  it("não quebra lista entre parênteses", () => {
    const f = extractFeatures(`Crie um aplicativo "DermaGlow" de cuidados com a pele: rotina da manhã (limpeza, sérum, protetor), rotina da noite, diário de pele, hidratação.`);
    expect(f.some((x) => /\)/.test(x.name))).toBe(false);
    expect(f.find((x) => /manh/i.test(x.name))?.detail).toContain("sérum");
  });
});
