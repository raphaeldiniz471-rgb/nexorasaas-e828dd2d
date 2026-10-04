import { describe, it, expect } from "vitest";
import { deriveKeys, sealDocument, openDocument, blindIndex, normalizePath, decryptValue, TOKEN_PREFIX } from "../crypto";

const M = "x".repeat(64);
describe("vault crypto", () => {
  it("cifra campos sensíveis e abre de volta", async () => {
    const k = await deriveKeys(M, "u1:p1");
    const s = await sealDocument(k, { nome: "Ana", senha: "123", cpf: "111", obs: "ok" }, ["obs"]);
    expect(String(s.data.senha).startsWith(TOKEN_PREFIX)).toBe(true);
    expect(JSON.stringify(s.data)).not.toContain("111");
    expect(s.data.nome).toBe("Ana");
    expect(s.fields.sort()).toEqual(["cpf", "obs", "senha"]);
    expect(await openDocument(k, s.data)).toEqual({ nome: "Ana", senha: "123", cpf: "111", obs: "ok" });
  });
  it("isola chaves entre projetos e detecta adulteração", async () => {
    const a = await deriveKeys(M, "u1:p1"), b = await deriveKeys(M, "u1:p2");
    const s = await sealDocument(a, { token: "abc" });
    await expect(decryptValue(b, s.data.token as string)).rejects.toThrow();
    const t = (s.data.token as string).slice(0, -2) + "AA";
    await expect(decryptValue(a, t)).rejects.toThrow();
    expect(await blindIndex(a, "X@a.com")).toBe(await blindIndex(a, "x@a.com "));
    expect(await blindIndex(a, "x")).not.toBe(await blindIndex(b, "x"));
  });
  it("valida caminhos", () => {
    expect(normalizePath("pedidos//2026/a.json")).toEqual({ path: "/pedidos/2026/a.json", folder: "/pedidos/2026", name: "a.json" });
    expect(() => normalizePath("/a/../b")).toThrow();
  });
  it("exige chave mestra", async () => {
    await expect(deriveKeys("curta", "s")).rejects.toThrow();
  });
});
