import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
const P = "Cria um app para eu gerenciar a minha vida financeira ele vai se chamar nexorafinance e tbm vai ter a aba gastos aonde eu adiciono meus gastos e ganhos, mercado mensal, e a aba perfil";
const architect = { appName: "nexorafinance", nature: "digital", kind: "finance", theme: { mode: "dark", colors: ["#0b0e14", "#10b981"] }, heroScene: "", tabs: [{ name: "Início", purpose: "", functions: [], behavior: "", design: "" }, { name: "Gastos", purpose: "", functions: [], behavior: "", design: "" }, { name: "Perfil", purpose: "", functions: [], behavior: "", design: "" }], allow: { routine: false, whatsapp: false, route: false, call: false, prices: false } } as const;
describe("IA lê, Camaleão executa", () => {
  it("usa nome, abas e cores da IA", () => {
    const r = runEngineV2({ prompt: P, projectName: "mensal", architect: architect as never });
    expect(r.ok && r.stages).toContain("app:chameleon-ai");
    if (!r.ok) return;
    expect(r.html).toContain("<title>nexorafinance</title>");
    expect(r.html).not.toContain("<title>mensal");
    expect(r.html).toContain("#10b981");
    expect(r.html).toContain("Gastos");
  });
  it("sem ficha da IA, segue o fluxo antigo", () => {
    const r = runEngineV2({ prompt: P });
    expect(r.ok && r.stages).not.toContain("app:chameleon-ai");
  });
});
