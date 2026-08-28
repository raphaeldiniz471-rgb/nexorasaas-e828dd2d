import { describe, expect, it } from "vitest";
import { buildVisualGenerationPlan, interpretPrompt } from "../index";

const plan = (prompt: string, seed = "sem-1") => buildVisualGenerationPlan({ prompt, seed });

describe("extração contextual (heading não contamina goal)", () => {
  it("TESTE 1 — heading vira business/niche, nunca goal", () => {
    const i = interpretPrompt("PROMPT — SITE PREMIUM PARA BARBEARIA");
    expect(i.business.toLowerCase()).toContain("barbearia");
    expect(i.niche.toLowerCase()).toContain("barbearia");
    expect(i.goalIntent.primary).not.toBe("barbearia");
    expect(i.goal.toLowerCase()).not.toBe("barbearia");
  });

  it("TESTE 2 — objetivo explícito com canal", () => {
    const i = interpretPrompt("site para barbearia com foco em agendamento pelo WhatsApp");
    expect(i.goalIntent.primary).toBe("scheduling");
    expect(i.goalIntent.channel).toBe("whatsapp");
    expect(i.business.toLowerCase()).toContain("barbearia");
  });
});

describe("negação", () => {
  it("TESTE 3 — 'Não inclua FAQ.' não vira pedido", () => {
    const i = interpretPrompt("Crie um site para uma clínica. Não inclua FAQ.");
    expect(i.explicitSectionRequests).not.toContain("faq");
    expect(i.negativeStructureHints).toContain("faq-as-mandatory-section");
    expect(i.features).not.toContain("faq");
  });

  it("TESTE 4 — pedido positivo entra em explicitSectionRequests", () => {
    const i = interpretPrompt("Crie um site para uma clínica. Inclua uma seção de FAQ.");
    expect(i.explicitSectionRequests).toContain("faq");
  });

  it("TESTE 5 — negação estrutural + pedidos positivos", () => {
    const i = interpretPrompt(
      "Não use a estrutura tradicional: Hero → Problema → Solução → Benefícios → Depoimentos → FAQ → CTA.\nInclua galeria, equipe e localização.",
    );
    expect(i.negativeStructureHints).toContain("canonical-hero-problem-solution-flow");
    expect(i.explicitSectionRequests).toEqual(expect.arrayContaining(["gallery", "team", "location"]));
    expect(i.explicitSectionRequests).not.toContain("faq");
  });
});

describe("densidade nunca apaga conteúdo", () => {
  it("TESTE 6 — espaço negativo + 8 seções", () => {
    const p = plan("Use bastante espaço negativo, mas crie 8 seções para um estúdio de design.");
    expect(["ultra-low", "low"]).toContain(p.interpretation.density);
    expect(p.architecture.sectionCount).toBeGreaterThanOrEqual(8);
  });

  it("TESTE 7 — prompt longo preserva todos os requisitos explícitos", () => {
    const long = `PROMPT — SITE PREMIUM PARA BARBEARIA

Crie um site completo para uma barbearia moderna, com foco em agendamento pelo WhatsApp.

Quero uma identidade visual premium, masculina e sofisticada.

Não use obrigatoriamente a estrutura tradicional de Hero → Problema → Solução → Benefícios → Depoimentos → Oferta → FAQ → CTA.

Crie uma apresentação visual de serviços.
Mostre a experiência da barbearia.
Crie uma galeria.
Apresente os barbeiros.
Inclua prova social.
Inclua localização.

O site deve ter bastante espaço negativo.`;
    const p = plan(long, "barber-long");
    const i = p.interpretation;
    expect(i.business.toLowerCase()).toContain("barbearia");
    expect(i.goalIntent.primary).toBe("scheduling");
    expect(i.goalIntent.channel).toBe("whatsapp");
    expect(i.contentVolume).toBe("rich");
    expect(i.explicitSectionRequests).toEqual(
      expect.arrayContaining(["services", "experience", "gallery", "team", "social_proof", "location"]),
    );
    expect(i.explicitSectionRequests).not.toContain("faq");

    const kinds = p.architecture.sections.map((s) => s.kind);
    for (const k of ["offer", "story", "gallery", "people", "proof", "location"]) expect(kinds).toContain(k);
    expect(kinds).not.toContain("faq");
  });
});

describe("regressão", () => {
  it("TESTE 8 — prompts curtos continuam funcionando", () => {
    const p = plan("site para pizzaria com cardápio e reserva de mesa");
    expect(p.architecture.sections.length).toBeGreaterThan(1);
    expect(p.interpretation.business.toLowerCase()).toContain("pizzaria");
    expect(p.directive).toMatch(/DIREÇÃO DE ARTE NEXORA/);
  });
});
