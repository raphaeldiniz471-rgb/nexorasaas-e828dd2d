import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeImages } from "../vision.server";

const img = { name: "a.jpg", type: "image/jpeg", dataUrl: "data:image/jpeg;base64,AAAA" };
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("visão do Assistente", () => {
  it("usa a chave direta do Google antes do gateway", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g"); vi.stubEnv("LOVABLE_API_KEY", "l");
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok({ candidates: [{ content: { parts: [{ text: "Painel do Meta Ads" }] } }] }));
    expect(await analyzeImages({ message: "o que é?", images: [img] })).toBe("Painel do Meta Ads");
    expect(String(f.mock.calls[0]?.[0])).toContain("generativelanguage.googleapis.com");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("cai no gateway quando o Google falha", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g"); vi.stubEnv("LOVABLE_API_KEY", "l");
    const f = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(ok({ choices: [{ message: { content: "via gateway" } }] }));
    expect(await analyzeImages({ message: "", images: [img] })).toBe("via gateway");
    expect(String(f.mock.calls[2]?.[0])).toContain("ai.gateway.lovable.dev");
  });
});
