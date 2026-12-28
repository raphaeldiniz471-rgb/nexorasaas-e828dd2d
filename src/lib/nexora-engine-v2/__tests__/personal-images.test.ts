import { describe, it, expect } from "vitest";
import { canGenerateAiImages } from "../image-policy";
describe("imagens IA em apps pessoais", () => {
  it("app de finanças libera IA de imagens", () => {
    expect(canGenerateAiImages("Cria um app para eu gerenciar a minha vida financeira ele vai se chamar nexorafinance com aba gastos aonde eu adiciono meus gastos")).toBe(true);
  });
  it("site institucional também pode gerar sua capa", () => {
    expect(canGenerateAiImages("Crie um site institucional para meu escritório de advocacia")).toBe(true);
  });
});
