import { describe, it, expect } from "vitest";
import { nextProviderStep, maskSecrets, providersFor } from "../providers";
import { planChunks, remainingChunks, contentRange, createUploadRequest, playbackUrl, normalizeMediaStatus, resumePosition, pickVariant, playerHtml } from "../media/stream";
import { createGraph } from "../social/graph";
import { createLedger, verifyWebhook, hmacHex, normalizeBaasEvent, toCents } from "../ledger/ledger";
import { buildManifest, buildServiceWorker, buildCapacitorConfig, exportNativeBundle, toAppId } from "../native/shell";
import { compileIdea, detectArchetypes } from "../compiler/schema";

describe("Provedores agnósticos", () => {
  it("pergunta provedor, depois chaves, valida e fica pronto", () => {
    expect(nextProviderStep("media", null, {}).kind).toBe("ask_provider");
    expect(nextProviderStep("media", "mux", {}).kind).toBe("ask_keys");
    expect(nextProviderStep("media", "bunny", { libraryId: "abc", apiKey: "x".repeat(25) }).kind).toBe("invalid_keys");
    expect(nextProviderStep("media", "bunny", { libraryId: "123", apiKey: "x".repeat(25) })).toEqual({ kind: "ready", provider: "bunny" });
    expect(providersFor("baas").length).toBe(3);
    expect(maskSecrets("minha chave abcdefghij123", ["abcdefghij123"])).toBe("minha chave [chave protegida]");
  });
});

describe("Sub 2 — Mídia", () => {
  it("divide em pedaços e retoma", () => {
    const c = planChunks(20 * 1024 * 1024, 8 * 1024 * 1024);
    expect(c.length).toBe(3); expect(c[2]!.end).toBe(20 * 1024 * 1024 - 1);
    expect(contentRange(c[0]!, 100)).toMatch(/^bytes 0-/); expect(remainingChunks(c, new Set([0, 2])).map((x) => x.index)).toEqual([1]);
    expect(() => planChunks(0)).toThrow();
  });
  it("adaptadores dos 3 provedores", () => {
    expect(createUploadRequest("mux", { tokenId: "a", tokenSecret: "b" }, "t").headers.Authorization).toBe("Basic " + btoa("a:b"));
    expect(createUploadRequest("cloudflare", { accountId: "acc", apiToken: "tk" }, "t").url).toContain("/accounts/acc/stream/direct_upload");
    expect(createUploadRequest("bunny", { libraryId: "9", apiKey: "k" }, "t").headers.AccessKey).toBe("k");
    expect(playbackUrl("mux", "abcd1234")).toBe("https://stream.mux.com/abcd1234.m3u8"); expect(() => playbackUrl("mux", "../x")).toThrow();
    expect(normalizeMediaStatus("mux", { type: "video.asset.ready", data: { playback_ids: [{ id: "p1" }] } })).toEqual({ id: "p1", status: "ready" });
    expect(normalizeMediaStatus("cloudflare", { uid: "u", status: { state: "error" } })!.status).toBe("error");
    expect(normalizeMediaStatus("bunny", { VideoGuid: "g", Status: 3 })!.status).toBe("ready");
  });
  it("retomada, ABR e player", () => {
    expect(resumePosition(300, 1000)).toBe(298); expect(resumePosition(990, 1000)).toBe(0); expect(resumePosition(10, 0)).toBe(0);
    expect(pickVariant([800, 2500, 5000], 6000, 30)).toBe(5000); expect(pickVariant([800, 2500, 5000], 6000, 2)).toBe(2500); expect(pickVariant([800], 100, 2)).toBe(800);
    expect(playerHtml("https://x/a.m3u8", "audio", "a")).toContain("<audio");
  });
});

describe("Sub 3 — Grafo e feed", () => {
  it("segue, mútuo, bloqueio, curtidas, árvore, menções e cursor", () => {
    const g = createGraph();
    g.follow("ana", "bia", 1); g.follow("bia", "ana", 2); expect(g.isMutual("ana", "bia")).toBe(true); expect(() => g.follow("ana", "ana")).toThrow("SELF_FOLLOW");
    for (let i = 0; i < 5; i++) g.post("bia", `post ${i}`, 100); // mesmo horário: desempate por id
    const p = g.post("bia", "oi @ana", 200);
    expect(g.like("ana", p.id)).toBe(true); expect(g.like("ana", p.id)).toBe(false); expect(g.likeCount(p.id)).toBe(0);
    const c = g.comment("ana", p.id, "top"); g.comment("bia", p.id, "valeu", c.id);
    expect(g.thread(p.id)[0]!.replies[0]!.text).toBe("valeu"); expect(() => g.comment("ana", p.id, "x", "nope")).toThrow("BAD_PARENT");
    const p1 = g.feed("ana", 4); const p2 = g.feed("ana", 4, p1.next!);
    const ids = [...p1.items, ...p2.items].map((x) => x.id); expect(new Set(ids).size).toBe(6); expect(p2.next).toBeNull(); expect(p1.items[0]!.id).toBe(p.id);
    expect(g.notifications("ana").some((n) => n.kind === "mention")).toBe(true);
    g.block("ana", "bia"); expect(g.feed("ana").items.every((x) => x.author !== "bia")).toBe(true); expect(() => g.like("bia", p.id)).toThrow("BLOCKED");
  });
});

describe("Sub 4 — Razão financeiro", () => {
  it("partidas dobradas, saldo, idempotência e anti-adulteração", async () => {
    const L = createLedger();
    await L.deposit("d1", "wallet:ana", 10000); await L.deposit("d1", "wallet:ana", 10000);
    expect(L.balance("wallet:ana")).toBe(10000);
    await L.transfer("t1", "wallet:ana", "wallet:bia", 2550); expect(L.balance("wallet:bia")).toBe(2550); expect(L.balance("wallet:ana")).toBe(7450);
    await expect(L.transfer("t2", "wallet:bia", "wallet:ana", 9999)).rejects.toThrow("INSUFFICIENT_FUNDS");
    await expect(L.post("x", [{ account: "a", amount: 1 }, { account: "b", amount: -2 }])).rejects.toThrow("UNBALANCED");
    await expect(L.post("y", [{ account: "a", amount: 1.5 }, { account: "b", amount: -1.5 }])).rejects.toThrow("INVALID_AMOUNT");
    expect(await L.verify()).toEqual({ ok: true }); expect(L.trialBalanceZero()).toBe(true);
    (L.entries()[0]!.postings as any)[0].amount = 1; // cópia: não afeta
    const raw = (L as any); expect(await raw.verify()).toEqual({ ok: true });
  });
  it("detecta adulteração direta", async () => {
    const L = createLedger(); await L.deposit("a", "wallet:x", 100); await L.deposit("b", "wallet:x", 200);
    const e = (L.entries as any)(); const ref = e[0]; ref.memo = "hack"; // mesmo objeto interno? entries() é cópia rasa → objetos compartilhados
    expect((await L.verify()).ok).toBe(false);
  });
  it("webhook HMAC com anti-replay e conciliação", async () => {
    const sig = await hmacHex("segredo123", "1000.{}");
    expect(await verifyWebhook("segredo123", "{}", sig, 1000, 2000)).toBe(true);
    expect(await verifyWebhook("segredo123", "{}", sig, 1000, 1000 + 10 * 60_000)).toBe(false);
    expect(await verifyWebhook("outro", "{}", sig, 1000, 2000)).toBe(false);
    expect(normalizeBaasEvent("asaas", { event: "PAYMENT_RECEIVED", payment: { id: "p", value: 12.34, externalReference: "ana" } })).toEqual({ key: "asaas:p", account: "wallet:ana", cents: 1234 });
    expect(toCents("1.234,56")).toBe(123456);
  });
});

describe("Sub 5 — Shell nativo", () => {
  const a = { name: "NexoraFinanceiro", themeColor: "#00c853", bgColor: "#000000", icon192: "/i192.png", icon512: "/i512.png" };
  it("manifesto, SW e Capacitor válidos", () => {
    const m = buildManifest(a); expect(m.display).toBe("standalone"); expect(m.short_name.length).toBeLessThanOrEqual(12);
    expect(() => buildManifest({ ...a, themeColor: "verde" })).toThrow("themeColor");
    const sw = buildServiceWorker("3", ["/"]); expect(() => new Function(sw)).not.toThrow(); expect(sw).toContain("push"); expect(sw).toContain("range");
    expect(toAppId("Nexora Financeiro")).toBe("app.nexora.nexorafinanceiro");
    expect(buildCapacitorConfig(a, "https://mynexora.org/x").server.cleartext).toBe(false); expect(() => buildCapacitorConfig(a, "http://x")).toThrow("HTTPS_REQUIRED");
    expect(Object.keys(exportNativeBundle(a, "https://mynexora.org"))).toEqual(["manifest.webmanifest", "sw.js", "capacitor.config.json"]);
  });
});

describe("Sub 6 — Compilador", () => {
  it("detecta arquiteturas e gera SQL com RLS", () => {
    expect(detectArchetypes("um app tipo Uber com motorista")).toEqual(["RIDE_SHARING"]);
    const r = compileIdea("Meu App!", "quero um streaming de vídeos com rede social e comentários");
    if (!r.ok) throw new Error(); expect(r.archetypes).toEqual(["STREAMING", "SOCIAL_FEED"]);
    expect(r.sql).toContain("create schema if not exists app_meu_app_;");
    const tables = (r.sql.match(/create table/g) ?? []).length; expect((r.sql.match(/enable row level security/g) ?? []).length).toBe(tables);
    expect(r.sql).not.toMatch(/insert, update, delete on \S+ to anon/); expect(r.capabilities).toContain("media");
    expect(compileIdea("x", "fintech carteira").ok && compileIdea("x", "fintech").ok).toBe(true);
    expect(compileIdea("x", "algo genérico").ok).toBe(false);
  });
});
