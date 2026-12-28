import { describe, expect, it } from "vitest";
import {
  APP_LOCK_MINUTES,
  APP_MAX_ACCOUNTS_PER_IP,
  APP_MAX_FAILED_LOGINS,
  hashPassword,
  injectAppAuthMeta,
  publicApiOrigin,
  signToken,
  verifyPassword,
  verifyToken,
} from "@/lib/app-auth";
import { entryGate } from "@/lib/nexora-engine-v2/prompt-tabs";

describe("contas dos apps gerados", () => {
  it("senha certa entra, senha errada não", async () => {
    const h = await hashPassword("segredo123");
    expect(h).not.toContain("segredo123");
    expect(await verifyPassword("segredo123", h)).toBe(true);
    expect(await verifyPassword("segredo124", h)).toBe(false);
  });

  it("sessão assinada não aceita alteração nem outro segredo", async () => {
    const t = await signToken({ u: "a", p: "b", k: "s" }, "k1", 60);
    expect((await verifyToken<{ u: string }>(t, "k1"))?.u).toBe("a");
    expect(await verifyToken(t, "k2")).toBeNull();
    const [b, s] = t.split(".");
    expect(await verifyToken(`${b}x.${s}`, "k1")).toBeNull();
  });

  it("sessão expirada é recusada", async () => {
    expect(await verifyToken(await signToken({ u: "a" }, "k", -1), "k")).toBeNull();
  });

  it("limites: 5 contas por rede e bloqueio de 15 min após 5 erros", () => {
    expect(APP_MAX_ACCOUNTS_PER_IP).toBe(5);
    expect(APP_MAX_FAILED_LOGINS).toBe(5);
    expect(APP_LOCK_MINUTES).toBe(15);
  });

  it("marca o app com o projeto só quando há tela de entrada", () => {
    const html = `<html><head></head><body>${entryGate("X")}</body></html>`;
    const out = injectAppAuthMeta(html, "p1", "https://exemplo.app/");
    expect(out).toContain('<meta name="nx-app" content="p1" data-api="https://exemplo.app">');
    expect(injectAppAuthMeta(out, "p1", "https://exemplo.app")).toBe(out);
    expect(injectAppAuthMeta("<html><head></head></html>", "p1", "https://e")).not.toContain("nx-app");
  });
});

describe("origem pública da API dos apps", () => {
  const req = (u: string, h: Record<string, string> = {}) => new Request(u, { headers: h });
  it("mantém a origem real quando o servidor já vê o domínio público", () => {
    expect(publicApiOrigin(req("https://mynexora.org/s/x", { "x-forwarded-host": "evil.test" }))).toBe("https://mynexora.org");
  });
  it("atrás de proxy usa o host repassado, nunca localhost", () => {
    expect(publicApiOrigin(req("http://localhost:8080/api/public/preview/p", { "x-forwarded-host": "app.lovable.app", "x-forwarded-proto": "https" }))).toBe("https://app.lovable.app");
  });
  it("sem host repassado usa a página https que abriu a prévia", () => {
    expect(publicApiOrigin(req("http://localhost:8080/api/public/preview/p", { referer: "https://id-preview.lovable.app/ai-builder" }))).toBe("https://id-preview.lovable.app");
  });
  it("teste local sem proxy continua em localhost", () => {
    expect(publicApiOrigin(req("http://localhost:8080/api/public/preview/p"))).toBe("http://localhost:8080");
  });
});

describe("perfil da conta do app", () => {
  it("tema: padrão do app, claro ou escuro; idioma: pt-BR, en-US ou es-ES", async () => {
    const { APP_THEMES, APP_LOCALES } = await import("@/lib/app-auth");
    expect([...APP_THEMES]).toEqual(["app", "light", "dark"]);
    expect([...APP_LOCALES]).toEqual(["pt-BR", "en-US", "es-ES"]);
  });

  it("foto: só PNG, JPG ou WebP reais de até 2 MB", async () => {
    const { avatarMime, APP_AVATAR_LIMIT } = await import("@/lib/app-auth");
    expect(APP_AVATAR_LIMIT).toBe(2 * 1024 * 1024);
    expect(avatarMime(Uint8Array.from([255, 216, 255, 224, 0]))).toBe("image/jpeg");
    expect(avatarMime(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe("image/png");
    expect(avatarMime(new TextEncoder().encode("%PDF-1.7"))).toBeNull();
    expect(avatarMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    const big = new Uint8Array(APP_AVATAR_LIMIT + 1); big.set([255, 216, 255]);
    expect(avatarMime(big)).toBeNull();
  });
});
