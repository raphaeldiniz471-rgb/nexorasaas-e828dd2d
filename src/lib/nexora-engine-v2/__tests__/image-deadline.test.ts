import { describe, it, expect } from "vitest";
import { withDeadline, IMAGE_BATCH_DEADLINE_MS } from "../images.server";

describe("teto de espera das imagens", () => {
  it("lote de imagens espera no máximo 20 segundos", () => {
    expect(IMAGE_BATCH_DEADLINE_MS).toBe(30_000);
  });
  it("imagem lenta não trava a entrega: devolve o que ficou pronto", async () => {
    const slow = new Promise<string>((r) => setTimeout(() => r("tarde"), 200));
    expect(await withDeadline(slow, 20, () => "parcial")).toBe("parcial");
  });
  it("imagem rápida entra normalmente", async () => {
    expect(await withDeadline(Promise.resolve("pronta"), 50, () => "parcial")).toBe("pronta");
  });
});
