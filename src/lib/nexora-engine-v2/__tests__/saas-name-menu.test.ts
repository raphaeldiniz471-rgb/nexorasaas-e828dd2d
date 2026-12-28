import { describe, it, expect } from "vitest";
import { pickAppBrandV2 } from "../index";
import { parseRequirements } from "../structure";
describe("SaaS nome e menu", () => {
  it("nome entre aspas vence", () => { expect(pickAppBrandV2('Crie o "NexusCRM Pro" — SaaS B2B')?.[1]).toBe("NexusCRM Pro"); });
  it("nome logo após o verbo, antes dos dois-pontos, é a marca", () => {
    expect(pickAppBrandV2("Crie o ApexRevenue: software SaaS de inteligência de receita B2B.\nÚltimos pagamentos com data, nome da empresa e etiqueta de status.")?.[1]).toBe("ApexRevenue");
    expect(pickAppBrandV2("Crie o Veloce Fleet: plataforma de gestão de frotas")?.[1]).toBe("Veloce Fleet");
    expect(pickAppBrandV2("Crie o Sistema: controle de estoque")).toBeNull();
  });
  it("campo escrito com sublinhado ganha rótulo legível e mantém o mesmo nome técnico", () => {
    const f = parseRequirements("Fatura (cliente, valor, data_vencimento, status)").entities[0]?.fields.find((x) => x.name === "data_vencimento");
    expect(f?.label).toBe("Data vencimento");
  });
  it("requisito técnico não vira tela", () => {
    const r = parseRequirements("Empresas (Razão Social, CNPJ). Clientes (Nome, E-mail). Totalmente responsivo (desktop com sidebar, mobile com gaveta).");
    expect(r.entities.map((e) => e.label).some((l) => /responsivo/i.test(l))).toBe(false);
  });
});
