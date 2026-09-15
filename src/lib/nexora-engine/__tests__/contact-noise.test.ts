import { describe, expect, it } from "vitest";
import { extractRequirements } from "../requirements";

describe("contact noise nunca vira serviço", () => {
  it("telefone solto no prompt não entra como serviço nem oferta", () => {
    const req = extractRequirements(
      "Quero um site para minha loja. Serviços: conserto de telas, troca de bateria, +55 21 98888-7766, venda de capinhas."
    );
    const names = req.services.map((s) => s.name).join(" | ");
    expect(names).toContain("conserto de telas");
    expect(names).not.toMatch(/98888/);
    expect(names).not.toMatch(/\+55/);
  });

  it("texto livre com WhatsApp não contamina a lista", () => {
    const req = extractRequirements(
      "Trabalhamos com corte social, barba na toalha e combo. Meu whatsapp é 21988887766."
    );
    const names = req.services.map((s) => s.name).join(" | ");
    expect(names).not.toMatch(/21988887766/);
  });

  it("item que é majoritariamente dígitos é descartado", () => {
    const req = extractRequirements("Serviços: 11 98888-7766, limpeza de pele");
    expect(req.services.map((s) => s.name).join(" ")).not.toMatch(/98888/);
  });

  it("cores de uma instrução seguinte nunca viram serviços", () => {
    const req = extractRequirements(
      "Serviços: corte masculino R$ 45, barba R$ 35, corte e barba R$ 70. Use preto e dourado, visual clássico profissional.",
    );
    const names = req.services.map((s) => s.name).join(" | ");
    expect(names).not.toMatch(/preto|dourado|visual clássico/i);
    expect(names).toContain("corte masculino");
    expect(names).toContain("barba");
  });
});

import { describe as d2, expect as e2, it as i2 } from "vitest";
import { buildBriefing } from "../briefing";

d2("telefone nunca vira oferta", () => {
  i2("mantém contato fora de serviços e endereço", () => {
    const b = buildBriefing(
      'Site para o restaurante "Casa do Sabor". Serviços: +55 21 98888-7766, Almoço executivo R$ 39. Endereço: "Venha conhecer a Casa do Sabor". WhatsApp: +55 21 98888-7766',
    );
    e2(b.serviceFacts.some((s) => /98888/.test(s.name))).toBe(false);
    e2(b.addressLines.some((a) => /Venha conhecer/.test(a))).toBe(false);
    e2(b.contacts.whatsapp).toContain("5521988887766");
  });
});
