import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { isSafeWebhookUrl, signWebhook, statusMessage, waDigits } from "./app-webhooks";

describe("app webhooks", () => {
  it("aceita só https público", () => {
    expect(isSafeWebhookUrl("https://hook.n8n.cloud/webhook/abc")).toBe(true);
    for (const u of ["http://example.com", "https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.5/x", "https://192.168.1.2/x", "https://169.254.169.254/x", "https://u:p@example.com", "https://[::1]/x", "nada"])
      expect(isSafeWebhookUrl(u)).toBe(false);
  });
  it("assina t.body com HMAC-SHA256", async () => {
    const s = await signWebhook("seg", '{"a":1}', 1700000000);
    expect(s).toBe(`t=1700000000,v1=${createHmac("sha256", "seg").update('1700000000.{"a":1}').digest("hex")}`);
  });
  it("mensagem de status e telefone", () => {
    expect(statusMessage("order", "Ana Lima", "P1234", "pago")).toBe("Olá Ana, pagamento do pedido P1234 confirmado!");
    expect(waDigits("(11) 98888-7777")).toBe("5511988887777");
    expect(waDigits("123")).toBe("");
  });
});
