import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { publishTikTokWithToken, signState, verifyState, type OAuthState } from "../oauth.server";

const originalSecret = process.env["SOCIAL_TOKEN_SECRET"];
const originalPrivacy = process.env["TIKTOK_PRIVACY_LEVEL"];
const uid = "123e4567-e89b-42d3-a456-426614174000";
const accountId = "123e4567-e89b-42d3-a456-426614174001";

function state(ts = Date.now()): OAuthState {
  return { uid, platform: "tiktok", accountId, ts };
}

beforeEach(() => {
  process.env["SOCIAL_TOKEN_SECRET"] = "segredo-exclusivo-dos-testes";
  delete process.env["TIKTOK_PRIVACY_LEVEL"];
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env["SOCIAL_TOKEN_SECRET"];
  else process.env["SOCIAL_TOKEN_SECRET"] = originalSecret;
  if (originalPrivacy === undefined) delete process.env["TIKTOK_PRIVACY_LEVEL"];
  else process.env["TIKTOK_PRIVACY_LEVEL"] = originalPrivacy;
  vi.restoreAllMocks();
});

describe("OAuth do TikTok", () => {
  it("aceita um state assinado válido", () => {
    const expected = state();
    expect(verifyState(signState(expected))).toEqual(expected);
  });

  it("rejeita uma assinatura inválida", () => {
    const signed = signState(state());
    const invalid = `${signed.slice(0, signed.lastIndexOf(".") + 1)}invalida`;
    expect(() => verifyState(invalid)).toThrow("Estado de autorização inválido.");
  });

  it("rejeita um state expirado há mais de 15 minutos", () => {
    const expired = signState(state(Date.now() - 16 * 60 * 1000));
    expect(() => verifyState(expired)).toThrow("Autorização expirada. Tente conectar de novo.");
  });

  it("publica como SELF_ONLY quando TIKTOK_PRIVACY_LEVEL não está configurado", async () => {
    const uploadUrl = "https://upload.tiktok.example/video";
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({
        error: { code: "ok" },
        data: { upload_url: uploadUrl },
      }), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    const result = await publishTikTokWithToken(
      "token-de-teste",
      { title: "Vídeo de teste", mime_type: "video/mp4", content_base64: Buffer.from("video").toString("base64") },
      "Legenda de teste",
    );

    expect(result).toEqual({ status: "published", error: null });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://open.tiktokapis.com/v2/post/publish/video/init/");
    expect(options?.method).toBe("POST");
    const body = JSON.parse(String(options?.body)) as { post_info?: { privacy_level?: string } };
    expect(body.post_info?.privacy_level).toBe("SELF_ONLY");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(uploadUrl);
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("PUT");
  });
});
