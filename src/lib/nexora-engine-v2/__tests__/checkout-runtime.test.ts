import { describe, it, expect } from "vitest";
import { parsePriceBRL, checkoutRuntime } from "../checkout-runtime";

describe("checkout nativo do Camaleão", () => {
  it("lê preço em reais", () => {
    expect(parsePriceBRL("R$ 1.234,50")).toBe(1234.5);
    expect(parsePriceBRL("R$ 89")).toBe(89);
    expect(parsePriceBRL("Consultar")).toBe(0);
  });
  it("nunca marca pedido como pago no aparelho", () => {
    const h = checkoutRuntime("5511999999999", "a@b.com", "Loja", "", "");
    expect(h).not.toMatch(/status:\s*'pago'/);
    expect(h).toContain("aguardando pagamento");
  });
});
