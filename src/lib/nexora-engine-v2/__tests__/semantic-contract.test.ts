import { describe, it, expect } from "vitest";
import { sanitizeSaasTemplates } from "../shell";

describe("contrato semântico do SaaS", () => {
  it("mantém botões com data-view no painel da IA", () => {
    const o = sanitizeSaasTemplates({ dash: '<div class="x-dash"><button class="x-b" data-view="ent_pacientes">Ver</button><button data-view="new:pacientes">Novo</button></div>' });
    expect(o["dash"]).toContain('data-view="ent_pacientes"');
    expect(o["dash"]).toContain('data-view="new:pacientes"');
  });
  it("botão sem ação vira texto e fecha corretamente", () => {
    const o = sanitizeSaasTemplates({ dash: '<div><button>Solto</button><button data-view="planos">Planos</button></div>' });
    expect(o["dash"]).toBe('<div><span>Solto</span><button data-view="planos" type="button">Planos</button></div>');
  });
  it("rejeita data-view com valor perigoso", () => {
    const o = sanitizeSaasTemplates({ dash: '<div><button data-view="javascript:alert(1)">X</button></div>' });
    expect(o["dash"]).not.toContain("javascript");
  });
});
