import { describe, it, expect } from "vitest";
import { extractAppAccountsV2, stripCredentialsV2 } from "../accounts";
import { renderAppV2 } from "../apps";

describe("contas dono/admin V2", () => {
  it("extrai dono e admin com senha", () => {
    const a = extractAppAccountsV2("Crie uma loja. Conta dono: ana@x.com senha Abc12345. Administrador joao@y.com.br senha: Zz998877");
    expect(a).toEqual([
      { email: "ana@x.com", password: "Abc12345", role: "owner" },
      { email: "joao@y.com.br", password: "Zz998877", role: "admin" },
    ]);
  });
  it("ignora e-mail sem papel e remove senha do texto", () => {
    expect(extractAppAccountsV2("contato: loja@x.com")).toEqual([]);
    expect(stripCredentialsV2("dono a@b.com senha Segredo1")).not.toContain("Segredo1");
  });
  it("HTML nunca contém a senha e traz o painel", () => {
    const h = renderAppV2({ kind: "store", brand: "L", items: [{ name: "A", price: "R$ 1", description: null }], wa: "", cloud: { url: "u", key: "k", app: "1" } });
    expect(h).toContain("nx_app_roles");
    expect(h).not.toContain("Abc12345");
  });
});
