import { describe, it, expect } from "vitest";
import { saasAuthority } from "../saas/authority";
describe("Manual de autoridade SaaS", () => {
  const a = saasAuthority();
  it("exige métrica mestra com comparativo", () => expect(a).toMatch(/MÉTRICA MESTRA[\s\S]*vs período anterior/));
  it("proíbe empilhar em fila vertical", () => expect(a).toMatch(/proibido empilhar/));
  it("proíbe dados fora dos marcadores", () => expect(a).toMatch(/nunca escreva números/));
  it("cor do pedido prevalece", () => expect(a).toMatch(/cor citada no pedido prevalece/));
});
