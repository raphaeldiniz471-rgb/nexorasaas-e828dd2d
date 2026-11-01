import { describe, it, expect } from "vitest";
import { applyPromptRead } from "../prompt-read";
import { hasSovereignTabs } from "../prompt-tabs";

const P = [
  "> Crie um aplicativo mobile para a Clínica Lumina Dermatologia",
  "> Identidade visual: clean premium off-white com detalhes em azul cobalto",
  '> - **Aba 1 "Início":** boas-vindas',
  '> - **Aba 2 "Procedimentos":** lista',
  '> - **Aba 3 "Corpo Clínico":** equipe',
  '> - **Aba 4 "Planos de Cuidado":** planos',
  "> Design responsivo",
].join("\n");

describe("limpeza: abas e cores com > nunca somem", () => {
  const read = { kind: "booking", instructionLines: P.split("\n") };
  const out = applyPromptRead(P, read);
  it("mantém as 4 abas declaradas", () => {
    expect(out.prompt).toContain("Corpo Clínico");
    expect(out.prompt).toContain("Planos de Cuidado");
    expect(hasSovereignTabs(out.prompt)).toBe(true);
  });
  it("mantém a cor azul cobalto", () => expect(out.prompt).toContain("azul cobalto"));
  it("remove instrução pura", () => expect(out.prompt).not.toContain("Design responsivo"));
});
