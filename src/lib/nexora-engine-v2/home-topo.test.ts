import { describe, it, expect } from "vitest";
import { pickHomeTopo } from "./prompt-tabs";
describe("pickHomeTopo", () => {
  it("pedido explícito vence", () => {
    expect(pickHomeTopo("A", "quero carrossel")).toBe("carousel");
    expect(pickHomeTopo("A", "estilo editorial")).toBe("editorial");
    expect(pickHomeTopo("A", "layout bento")).toBe("bento");
  });
  it("estável e variado", () => {
    expect(pickHomeTopo("X", "p")).toBe(pickHomeTopo("X", "p"));
    const set = new Set(Array.from({ length: 30 }, (_, i) => pickHomeTopo("B" + i, "app")));
    expect(set.size).toBe(3);
  });
});
