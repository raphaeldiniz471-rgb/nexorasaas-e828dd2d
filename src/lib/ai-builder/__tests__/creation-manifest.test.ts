import { describe, it, expect } from "vitest";
import { creationManifest, creationStep, isCreationPrompt, projectKind } from "../creation-manifest";

describe("creation manifest", () => {
  it("loja lista checkout", () => { expect(creationManifest("Crie uma loja de ternos")).toContain("Montando carrinho e checkout"); });
  it("detecta tipos", () => {
    expect(projectKind("Crie um app de barbearia")).toBe("app");
    expect(projectKind("Crie um CRM de vendas")).toBe("crm");
    expect(projectKind("Crie um SaaS de estoque")).toBe("saas");
    expect(projectKind("Crie um site para advogado")).toBe("site");
  });
  it("CRM é prompt de criação", () => { expect(isCreationPrompt("crie um crm")).toBe(true); });
  it("última etapa nunca conclui sozinha", () => { expect(creationStep(999)).toBe(4); expect(creationStep(0)).toBe(0); });
});
