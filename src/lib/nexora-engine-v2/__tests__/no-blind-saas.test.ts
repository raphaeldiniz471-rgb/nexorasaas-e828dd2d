import { describe, it, expect } from "vitest";
import { detectAppKind } from "../apps";
describe("palavras soltas não decidem o tipo", () => {
  it("dashboard/painel sem pedido de plataforma não vira SaaS", () => {
    expect(detectAppKind("Projeto de controle com dashboard e painel de metas")).toBeNull();
  });
  it("SaaS explícito continua SaaS", () => expect(detectAppKind("Crie um SaaS de gestão")).toBe("saas"));
});
