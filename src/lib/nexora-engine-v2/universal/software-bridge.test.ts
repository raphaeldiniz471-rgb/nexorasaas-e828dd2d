import { afterEach, describe, expect, it, vi } from "vitest";
import { softwareRequest, sendSoftwareRequest, SoftwareOutcomeUnknown, frameClient } from "./software-bridge";
const p = "00000000-0000-4000-8000-000000000001";
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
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

  it("mantém novas escritas bloqueadas após uma resposta explicitamente incerta", async () => {
    const host = { postMessage: vi.fn() };
    let receive: ((e: MessageEvent) => void) | undefined;
    vi.stubGlobal("parent", host);
    vi.stubGlobal("addEventListener", (_name: string, listener: (e: MessageEvent) => void) => { receive = listener; });
    const client = frameClient("testnonce");
    const write = client.put("vendas", { id: p, valor: 100 });
    receive?.({ source: host, data: { nx: "testnonce", kind: "record-result", id: "1", error: "Resultado incerto", unknown: true } } as unknown as MessageEvent);
    await expect(write).rejects.toThrow("Resultado incerto");
    await expect(client.put("vendas", { id: p, valor: 200 })).rejects.toThrow("Confira a alteração não confirmada");
    expect(host.postMessage).toHaveBeenCalledTimes(1);
  });
  it("ignora resposta tardia depois do timeout e não destrava novas escritas", async () => {
    vi.useFakeTimers();
    const host = { postMessage: vi.fn() };
    let receive: ((e: MessageEvent) => void) | undefined;
    vi.stubGlobal("parent", host);
    vi.stubGlobal("addEventListener", (_name: string, listener: (e: MessageEvent) => void) => { receive = listener; });
    const client = frameClient("testnonce");
    const write = client.put("vendas", { id: p, valor: 100 });
    const timedOut = expect(write).rejects.toThrow("Operação não confirmada");
    await vi.advanceTimersByTimeAsync(90_000);
    await timedOut;
    receive?.({ source: host, data: { nx: "testnonce", kind: "record-result", id: "1", result: { ok: true } } } as unknown as MessageEvent);
    await expect(client.put("vendas", { id: p, valor: 200 })).rejects.toThrow("Confira a alteração não confirmada");
    expect(host.postMessage).toHaveBeenCalledTimes(1);
  });

  it("só recebe respostas do próprio pai e bloqueia novas escritas após timeout", async () => {
    vi.useFakeTimers();
    const host = { postMessage: vi.fn() };
    let receive: ((e: MessageEvent) => void) | undefined;
    vi.stubGlobal("parent", host);
    vi.stubGlobal("addEventListener", (_name: string, listener: (e: MessageEvent) => void) => { receive = listener; });
    const client = frameClient("testnonce");
    const page = client.list("vendas");
    const reply = (source: unknown, nx: string) => receive?.({ source, data: { nx, kind: "record-result", id: "1", result: { rows: { vendas: [{ id: p }] } } } } as MessageEvent);
    reply({}, "testnonce"); reply(host, "othernonce");
    expect(vi.getTimerCount()).toBe(1);
    reply(host, "testnonce");
    await expect(page).resolves.toEqual({ rows: [{ id: p }], complete: false });
    const write = client.put("vendas", { id: p, valor: 100 });
    const refused = expect(write).rejects.toThrow("Operação não confirmada");
    await vi.advanceTimersByTimeAsync(90_000); await refused;
    await expect(client.put("vendas", { id: p, valor: 100 })).rejects.toThrow("Confira a alteração não confirmada");
    expect(host.postMessage).toHaveBeenCalledTimes(2);
  });
});