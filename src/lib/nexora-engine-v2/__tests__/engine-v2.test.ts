import { describe, it, expect } from "vitest";
import { runEngineV2, cleanLabel, isEngineV2Active } from "../index";

const CONTAB = `Site para o escritório Contabilidade Demonstração.
Título: "SOLUÇÕES CONTÁBEIS DO TAMANHO DA SUA EMPRESA"
Serviços: Abertura de empresa, Imposto de renda, Folha de pagamento.
Endereço: Rua das Flores, 100, Centro, São Paulo - SP
E-mail: contato@demo.com.br
WhatsApp (11) 99999-9999`;

describe("Nexora Engine V2", () => {
  it("é o motor único (ligado por padrão)", () => {
    expect(isEngineV2Active()).toBe(true);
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

import { missingInfoV2, repairHtmlV2, runEngineV2 as run2 } from "../index";
describe("V2 reparo, perguntas e loja", () => {
  it("pergunta quando faltam serviços e contato", () => {
    const q = missingInfoV2({ prompt: "Crie um site para a Padaria Sol" , projectName: "Padaria Sol" });
    expect(q.length).toBeGreaterThanOrEqual(1);
  });
  it("repara links mortos", () => {
    const r = repairHtmlV2('<a href="#">x</a>');
    expect(r.html).toContain('href="#contato"');
    expect(r.fixes).toContain("dead_links");
  });
  it("loja gera carrinho com finalização pelo WhatsApp", () => {
    const r = run2({ prompt: "Crie a loja virtual Doces da Ana. Produtos: Bolo de pote R$ 12; Brigadeiro R$ 3. WhatsApp (11) 98888-7777", projectName: "Doces da Ana" });
    expect(r.ok && r.html.includes("data-add")).toBe(true);
  });
});

describe("V2 landing completa", () => {
  it("monta sobre, depoimento, faq, formulário e botão flutuante só com dados do prompt", async () => {
    const { runEngineV2 } = await import("../index");
    const r = runEngineV2({ prompt: `Site da Clínica Sorriso Vivo. Serviços: Limpeza R$ 150; Clareamento R$ 600. WhatsApp: (11) 98888-7777.
Sobre: Atendemos a família toda há 12 anos no centro de Campinas com cuidado humano.
P: Aceitam convênio?
R: Sim, os principais convênios odontológicos.`, images: ["https://x.test/a.jpg", "https://x.test/b.jpg"], projectName: "Clínica Sorriso Vivo" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.html).toContain('id="sobre"');
    expect(r.html).toContain("Aceitam convênio?");
    expect(r.html).toContain('data-section="form"');
    expect(r.html).toContain("v2-fab");
    expect(r.html).toContain("b.jpg");
    expect(r.html).not.toContain('id="depoimentos"');
  });
});
