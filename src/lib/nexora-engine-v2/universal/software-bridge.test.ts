import { describe, expect, it, vi } from "vitest";
import { softwareRequest, sendSoftwareRequest, SoftwareOutcomeUnknown } from "./software-bridge";
const p = "00000000-0000-4000-8000-000000000001";
describe("ponte dos módulos nativos", () => {
  it("fixa o projeto e recusa inspect, outros cadastros e dados indevidos", () => {
    expect(softwareRequest({ a: "list", p: "other", e: ["vendas"] }, p, ["vendas"])).toEqual({ a: "list", p, e: ["vendas"] });
    expect(softwareRequest({ a: "inspect", e: ["vendas"] }, p, ["vendas"])).toBeNull();
    expect(softwareRequest({ a: "list", e: ["segredo"] }, p, ["vendas"])).toBeNull();
    expect(softwareRequest({ a: "list", e: ["vendas"], url: "https://evil.test" }, p, ["vendas"])).toBeNull();
    expect(softwareRequest({ a: "put", e: "vendas", id: p, row: { valor: "x".repeat(65_000) } }, p, ["vendas"])).toBeNull();
  });
  it("usa apenas a API existente e não repete falhas", async () => {
    const request = softwareRequest({ a: "put", e: "vendas", id: p, row: { valor: 100 } }, p, ["vendas"])!;
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new Error("network"));
    await expect(sendSoftwareRequest(request, "private-test-token", new AbortController().signal, transport)).rejects.toBeInstanceOf(SoftwareOutcomeUnknown);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(transport.mock.calls[0]?.[0]).toBe("/api/public/app-records");
    expect(transport.mock.calls[0]?.[1]?.redirect).toBe("error");
    expect(transport.mock.calls[0]?.[1]?.body).not.toContain("private-test-token");
  });
  it("distingue recusa conhecida de resultado desconhecido e não aceita confirmação ausente", async () => {
    const request = softwareRequest({ a: "del", e: "vendas", id: p }, p, ["vendas"])!;
    const known = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ error: "Regra recusou" }, { status: 409 }));
    await expect(sendSoftwareRequest(request, "test", new AbortController().signal, known)).rejects.toThrow("Regra recusou");
    const unknown = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}));
    await expect(sendSoftwareRequest(request, "test", new AbortController().signal, unknown)).rejects.toBeInstanceOf(SoftwareOutcomeUnknown);
  });
});