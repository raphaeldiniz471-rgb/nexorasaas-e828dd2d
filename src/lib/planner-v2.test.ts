import { describe, it, expect } from "vitest";
import { planDeterministic } from "@/lib/site-chat-edit.server";
const html = "<html><head></head><body><h1>Barbearia Alfa</h1><p>Ola</p></body></html>";
describe("planner v2", () => {
  const cases: [string, boolean][] = [
    ["muda a cor do subtítulo para azul escuro", true],
    ["deixa a cor do preço dourado", true],
    ["muda o texto do rodapé para #111", true],
    ['troque "Barbearia Alfa" por "Barbearia Beta"', true],
    ['mude o título para "Studio Alfa"', true],
    ["aumenta a fonte dos títulos", true],
    ["centraliza os textos", true],
    ["deixa os botões arredondados 24px", true],
    ["esconde o rodapé", true],
    ["coloca os títulos em maiúsculo", true],
    ["cor de fundo do site bege", true],
    ["me conta uma piada", false],
  ];
  for (const [p, ok] of cases) {
    it(p, () => {
      const ops = planDeterministic(p, html);
      expect(!!ops, JSON.stringify(ops)).toBe(ok);
    });
  }
});
