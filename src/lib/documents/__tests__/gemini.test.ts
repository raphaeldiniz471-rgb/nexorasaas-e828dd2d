import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Gemini direto para documentos", () => {
  beforeEach(() => { vi.resetModules(); vi.stubEnv("GEMINI_API_KEY", "test-only-key"); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("uma etapa chama somente Gemini, com chave no cabeçalho e saída JSON", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"ok":true}' }] } }] })));
    vi.stubGlobal("fetch", fetch);
    const { documentGeminiJson } = await import("../gemini.server");
    expect(await documentGeminiJson("Teste", { request: "documento" })).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(1);
    const url = String(fetch.mock.calls[0]?.[0]);
    expect(url).toContain("gemini-3-flash-preview:generateContent");
    expect(url.includes("test-only-key")).toBe(false);
  });
  it("429 pausa novas chamadas sem repetir nem usar outro serviço", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("", { status: 429 }));
    vi.stubGlobal("fetch", fetch);
    const { documentGeminiJson } = await import("../gemini.server");
    await expect(documentGeminiJson("Teste", {})).rejects.toMatchObject({ code: "quota" });
    await expect(documentGeminiJson("Teste", {})).rejects.toMatchObject({ code: "quota" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("modelo indisponível tenta o próximo Flash uma única vez", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response("", { status: 404 })).mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"ok":true}' }] } }] })));
    vi.stubGlobal("fetch", fetch);
    const { documentGeminiJson } = await import("../gemini.server");
    expect(await documentGeminiJson("Teste", {})).toEqual({ ok: true });
    expect(String(fetch.mock.calls[1]?.[0])).toContain("gemini-3.5-flash");
  });
  it("403 é acesso recusado, não falta de créditos", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 403 })));
    const { documentGeminiJson } = await import("../gemini.server");
    await expect(documentGeminiJson("Teste", {})).rejects.toMatchObject({ code: "access" });
  });
  it("não aceita resposta truncada mesmo que contenha JSON válido", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: '{"ok":true}' }] } }] }))));
    const { documentGeminiJson } = await import("../gemini.server");
    await expect(documentGeminiJson("Teste", {})).rejects.toMatchObject({ code: "output" });
  });
});