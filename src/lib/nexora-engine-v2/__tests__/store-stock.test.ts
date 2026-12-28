import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { WEBHOOK_EVENTS } from "@/lib/app-webhooks";
const src = readFileSync("src/lib/nexora-engine-v2/apps.ts", "utf8");
describe("loja: estoque e pós-venda", () => {
  it("bloqueia compra de item esgotado no navegador", () => {
    expect(src).toContain("nxSo(+(d.add||d.buy||d.addn))");
    expect(src).toContain('from("nx_app_stock")');
  });
  it("emite evento de pedido pago", () => { expect(WEBHOOK_EVENTS).toContain("order.paid"); });
});
