import { describe, it, expect } from "vitest";
import { normalizeProjectCategory } from "./project-category";
describe("normalizeProjectCategory", () => {
  it("aceita application e website", () => {
    expect(normalizeProjectCategory("application")).toBe("application");
    expect(normalizeProjectCategory("website")).toBe("website");
  });
  it("converte store em ecommerce", () => expect(normalizeProjectCategory("store")).toBe("ecommerce"));
  it("valor inválido vira fallback sem lançar", () => {
    expect(normalizeProjectCategory("foo")).toBeNull();
    expect(normalizeProjectCategory("foo", "web")).toBe("web");
    expect(normalizeProjectCategory(undefined, "web")).toBe("web");
  });
});
