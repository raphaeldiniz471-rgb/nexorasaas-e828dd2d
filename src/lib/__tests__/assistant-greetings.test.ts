import { describe, expect, it } from "vitest";
import { courtesyLine, isCourtesy, parseGreeting, pureGreetingReply, quickAnswer, PLANS_SUMMARY } from "../assistant/greetings";

describe("banco de saudações", () => {
  const pure = ["bom dia", "Boa tarde!", "boa noite, tudo bem?", "oi", "Olá, como você está?", "opa, tudo certo?", "e aí, beleza?", "obrigado", "valeu!", "tchau"];
  for (const m of pure) {
    it(`só cortesia: "${m}"`, () => {
      const p = parseGreeting(m);
      expect(isCourtesy(p)).toBe(true);
      expect(p.rest).toBe("");
    });
  }

  it("bom dia + tudo bem → 'Bom dia! Tudo bem, sim.'", () => {
    expect(courtesyLine(parseGreeting("bom dia, tudo bem? quais os planos?"))).toBe("Bom dia! Tudo bem, sim.");
  });

  it("separa a pergunta real da saudação do print", () => {
    const p = parseGreeting("Opa bom dia, assistente como você está? Quais são os planos da nexora?");
    expect(p.period).toBe("dia");
    expect(p.askedWellbeing).toBe(true);
    expect(p.rest).toContain("planos da nexora");
    expect(quickAnswer(p.rest)).toBe(PLANS_SUMMARY);
  });

  it("saudação pura pergunta de volta", () => {
    expect(pureGreetingReply(parseGreeting("boa noite, tudo bem?"))).toBe("Boa noite! Tudo bem por aqui, e com você? Como posso ajudar?");
  });

  it("resumo de planos tem Free 50, Pro 150 e Pro+ 300 créditos/dia", () => {
    expect(PLANS_SUMMARY).toContain("Free:** 50 créditos/dia");
    expect(PLANS_SUMMARY).toContain("Pro:** 150 créditos/dia");
    expect(PLANS_SUMMARY).toContain("Pro+:** 300 créditos/dia");
  });

  it("não confunde plano de estudos com planos da Nexora", () => {
    expect(quickAnswer("crie um plano de estudo de matemática")).toBeNull();
  });

  it("pergunta sem saudação não vira cortesia", () => {
    expect(isCourtesy(parseGreeting("quanto é 2+2"))).toBe(false);
  });
});
