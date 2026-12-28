import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
const ar: any = { nature: "digital", kind: "finance", appName: "FinFlow", tabs: [], fields: [], categories: [], theme: { mode: "dark", colors: [] } };
describe("veredito da IA soberano", () => {
  it("'catálogo de produtos' solto não vira loja quando a IA diz app pessoal", () => {
    const r = runEngineV2({ prompt: "Aplicativo FinFlow de gastos com catálogo de produtos que comprei e vitrine de metas", architect: ar } as any);
    expect(r.stages).toContain("app:chameleon-ai");
  });
  it("loja real com preço continua loja", () => {
    const r = runEngineV2({ prompt: "Loja virtual Bella. Vestido R$ 120. Carrinho e checkout", architect: ar } as any);
    expect(r.stages).not.toContain("app:chameleon-ai");
  });
});
