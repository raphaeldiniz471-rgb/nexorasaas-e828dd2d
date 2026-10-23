import { describe, it, expect } from "vitest";
import { pixCode, pixKeyFromPrompt } from "../pix";
import { renderAppV2 } from "../apps";

describe("Pix direto da loja", () => {
  it("lê a chave Pix escrita no pedido", () => {
    expect(pixKeyFromPrompt("Loja de ternos. Chave Pix: loja@ternos.com.")).toBe("loja@ternos.com");
    expect(pixKeyFromPrompt("loja de ternos")).toBe("");
  });
  it("gera código com o valor exato do pedido e CRC válido", () => {
    const c = pixCode("loja@ternos.com", "Ternos Moda", "São Paulo", 195.5);
    expect(c).toContain("5406195.50");
    expect(c).toContain("br.gov.bcb.pix0115loja@ternos.com");
    expect(c).toContain("5911TERNOS MODA");
    expect(c).toMatch(/6304[0-9A-F]{4}$/);
  });
  it("CRC16 confere com o exemplo oficial", () => {
    const c = pixCode("123e4567-e12b-12d1-a456-426655440000", "Fulano de Tal", "BRASILIA", 1);
    const body = c.slice(0, -4);
    let crc = 0xffff;
    for (const ch of body) { crc ^= ch.charCodeAt(0) << 8; for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff; }
    expect(c.slice(-4)).toBe(crc.toString(16).toUpperCase().padStart(4, "0"));
  });
  it("loja com chave Pix leva a chave para a página e tem botão de voltar", () => {
    const h = renderAppV2({ kind: "store", brand: "Ternos Moda", items: [{ name: "Terno Slim", price: "R$ 200,00" }], wa: "", prompt: "loja de ternos chave pix: 11999998888" } as never);
    expect(h).toContain('"pix":"11999998888"');
    expect(h).toContain("Voltar para a loja");
    expect(h).toContain("function NXPIX");
  });
});
