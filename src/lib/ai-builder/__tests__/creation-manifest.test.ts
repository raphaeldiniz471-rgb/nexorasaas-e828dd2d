import { describe, it, expect } from "vitest";
import { creationManifest, isCreationPrompt } from "../creation-manifest";
describe("creation manifest", () => {
  it("loja lista checkout", () => { expect(creationManifest("Crie uma loja de ternos")).toContain("Checkout simplificado"); });
  it("detecta criação", () => { expect(isCreationPrompt("Crie uma loja de cafés")).toBe(true); expect(isCreationPrompt("mude a cor do botão")).toBe(false); });
});
