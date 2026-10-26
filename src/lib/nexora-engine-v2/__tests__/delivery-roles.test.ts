import { describe, expect, it } from "vitest";
import { fallbackBlueprint, renderBlueprintApp } from "../app-blueprint";
import { needsOwnerAccess, accessReply, ACCESS_ASK } from "../app-settings";
import { extractAppAccountsV2 } from "../accounts";

const P = "App de delivery chamado Burger com painel. Cardápio:\n- X Burger R$ 20,00\n- Coca R$ 6,00";
const cloud = { url: "https://x.supabase.co", key: "pk", app: "app-1" };

describe("papéis no app de delivery", () => {
  it("com contas: botão Conta e painel escondido até confirmar dono/admin", () => {
    const h = renderBlueprintApp(fallbackBlueprint(P), { prompt: P, cloud });
    expect(h).toContain('data-t="acct"');
    expect(h).toMatch(/id="navAdm" style="display:none"/);
    expect(h).toContain("nx_app_roles");
    expect(h).toContain("nx_dlv_orders");
    expect(needsOwnerAccess(h)).toBe(true);
  });
  it("cliente comum não abre o painel (aba volta para Conta)", () => {
    const h = renderBlueprintApp(fallbackBlueprint(P), { prompt: P, cloud });
    expect(h).toContain("if(t==='admin'&&D.cloud&&!ROLE)t='acct'");
  });
  it("sem contas não pede acesso", () => {
    expect(needsOwnerAccess(renderBlueprintApp(fallbackBlueprint(P), { prompt: P }))).toBe(false);
  });
  it("mensagem do dono vira papel de dono e administrador", () => {
    const a = extractAppAccountsV2("dono: ana@x.com senha 123456\nadministrador: bia@x.com senha abcdef");
    expect(a.map((x) => x.role)).toEqual(["owner", "admin"]);
    expect(accessReply([{ email: "ana@x.com", role: "owner", status: "criada" }])).toContain("como dono");
    expect(ACCESS_ASK).toContain("administrador");
  });
});
