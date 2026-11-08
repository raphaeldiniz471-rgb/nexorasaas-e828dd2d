import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { detectAppKind } from "../apps";
const P = `Aplicativo FinFlow para controle de finanças pessoais, despesas e gastos diários.
Tema escuro, destaques em verde esmeralda (#10b981).
Abas: Início, Gastos, Categorias, Perfil
1. Aba Gastos:
- Mercado mensal (alimentação)
- Assinatura de internet e streaming (serviços)`;
describe("finanças com assinatura de streaming", () => {
  it("não vira app de mídia", () => expect(detectAppKind(P)).toBeNull());
  it("ativa o Camaleão nas abas", () => {
    const r = runEngineV2({ prompt: P });
    expect(r.ok && r.stages).toContain("app:chameleon-tabs");
    if (r.ok) expect(r.html).toContain("FinFlow");
  });
  it("app de streaming explícito continua mídia", () => expect(detectAppKind("App de streaming de músicas")).toBe("media"));
});
