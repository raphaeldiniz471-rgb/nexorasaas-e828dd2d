import { describe, it, expect } from "vitest";
import { runEngineV2, cleanLabel, isEngineV2Active } from "../index";

const CONTAB = `Site para o escritório Contabilidade Demonstração.
Título: "SOLUÇÕES CONTÁBEIS DO TAMANHO DA SUA EMPRESA"
Serviços: Abertura de empresa, Imposto de renda, Folha de pagamento.
Endereço: Rua das Flores, 100, Centro, São Paulo - SP
E-mail: contato@demo.com.br
WhatsApp (11) 99999-9999`;

describe("Nexora Engine V2", () => {
  it("fica desligado por padrão", () => {
    expect(isEngineV2Active()).toBe(false);
  });
  it("remove rótulo de instrução do nome", () => {
    expect(cleanLabel("Barbearia dos Cria. IDENTIDADE")).toBe("Barbearia dos Cria");
  });
  it("gera site institucional com hero full-bleed e nunca lança", () => {
    const r = runEngineV2({ prompt: CONTAB, projectName: "Contabilidade Demonstração", images: ["https://example.com/a.jpg"] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.html).toContain('data-section="topbar"');
    expect(r.html).toContain("v2-hero has-img");
    expect(r.html).toContain("SOLUÇÕES CONTÁBEIS");
    expect(r.html).toContain("wa.me/");
    expect(r.html).not.toMatch(/IDENTIDADE|href="#"/);
  });
  it("entrada vazia falha com segurança", () => {
    expect(runEngineV2({ prompt: "" }).ok).toBe(false);
  });
});
