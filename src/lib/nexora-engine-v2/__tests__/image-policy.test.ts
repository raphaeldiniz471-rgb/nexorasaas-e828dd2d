import { describe, it, expect } from "vitest";
import { canGenerateAiImages } from "../image-policy";

describe("image-policy", () => {
  it("bloqueia IA em site institucional", () => {
    expect(canGenerateAiImages("Site institucional para escritório de contabilidade")).toBe(false);
  });
  it("libera IA em loja virtual", () => {
    expect(canGenerateAiImages("Crie uma loja virtual de roupas com carrinho")).toBe(true);
  });
});
