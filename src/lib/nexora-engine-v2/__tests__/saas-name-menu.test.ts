import { describe, it, expect } from "vitest";
import { pickAppBrandV2 } from "../index";
import { parseRequirements } from "../structure";
describe("SaaS nome e menu", () => {
  it("nome entre aspas vence", () => { expect(pickAppBrandV2('Crie o "NexusCRM Pro" — SaaS B2B')?.[1]).toBe("NexusCRM Pro"); });
  it("requisito técnico não vira tela", () => {
    const r = parseRequirements("Empresas (Razão Social, CNPJ). Clientes (Nome, E-mail). Totalmente responsivo (desktop com sidebar, mobile com gaveta).");
    expect(r.entities.map((e) => e.label).some((l) => /responsivo/i.test(l))).toBe(false);
  });
});
