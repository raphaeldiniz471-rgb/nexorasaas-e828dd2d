import { describe, it, expect } from "vitest";
import { canGenerateAiImages } from "../image-policy";

describe("image-policy", () => {
  it("libera a capa por IA em site institucional", () => {
    expect(canGenerateAiImages("Site institucional para escritório de contabilidade")).toBe(true);
  });
  it("libera IA em loja virtual", () => {
    expect(canGenerateAiImages("Crie uma loja virtual de roupas com carrinho")).toBe(true);
  });
});
