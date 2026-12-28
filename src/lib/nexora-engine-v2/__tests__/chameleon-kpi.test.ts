import { describe, it, expect } from "vitest";
import { buildChameleonSpec, renderChameleonApp } from "../chameleon";
describe("Camaleão alto nível", () => {
  const h = renderChameleonApp({ ...buildChameleonSpec("app de gastos. Categorias: Mercado, Transporte", "FinFlow"), img: { Mercado: "https://x.test/m.webp" } });
  it("tem painel de totais e telas vazias guiadas", () => {
    expect(h).toContain('id="kpi"');
    expect(h).toContain("Saldo");
    expect(h).toContain("Criar primeiro registro");
    expect(h).toContain('data-a="clear"');
  });
  it("leva as fotos das categorias", () => expect(h).toContain("https://x.test/m.webp"));
});
