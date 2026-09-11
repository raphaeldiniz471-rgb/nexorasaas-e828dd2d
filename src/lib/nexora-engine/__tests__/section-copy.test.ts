import { describe, expect, it } from "vitest";
import { buildBriefing } from "../briefing";
import { buildCopyBrief } from "../copy-brief";
import { buildStrategy } from "../strategy";
import { setUserSourceOfTruth } from "../user-content";

function make(prompt: string) {
  setUserSourceOfTruth(prompt);
  const briefing = buildBriefing(prompt);
  const strategy = buildStrategy(briefing);
  return { briefing, copy: buildCopyBrief(briefing, strategy, "section-copy-test") };
}

describe("copy estratégica em toda a página", () => {
  it("usa nome, objetivo, serviços, contato e localização nas áreas adequadas", () => {
    const { copy } = make([
      "Crie um site para a barbearia Navalha Nobre em Copacabana.",
      "Objetivo: gerar agendamentos pelo WhatsApp.",
      "Serviços: Corte R$ 45, Barba R$ 30.",
      "Diferenciais: atendimento com hora marcada.",
      "WhatsApp: (21) 99999-8888.",
      "Endereço: Rua Barata Ribeiro, 200.",
    ].join("\n"));

    expect(copy.sectionCopy.services.lead).toContain("Navalha Nobre");
    expect(copy.sectionCopy.services.lead).toContain("Corte");
    expect(copy.sectionCopy.location.lead).toContain("Copacabana");
    expect(copy.sectionCopy.contact.lead).toContain("Navalha Nobre");
    expect(copy.sectionCopy.cta.closing.toLowerCase()).toContain("gerar agendamentos");
  });

  it("escreve abertura contextual para todas as áreas publicáveis", () => {
    const { copy } = make("Site para a clínica Aurora. Serviços: avaliação, acompanhamento. Objetivo: gerar contatos.");
    const required = ["highlights", "services", "benefits", "gallery", "about", "process", "faq", "location", "contact", "cta"];
    for (const type of required) {
      expect(copy.sectionCopy[type]?.title).toBeTruthy();
      expect(copy.sectionCopy[type]?.lead).toBeTruthy();
    }
  });

  it("não inventa preço, endereço, horário, equipe ou depoimento ausentes", () => {
    const { copy } = make("Quero um site profissional para uma pet shop chamada Pata Viva. Serviço: banho e tosa. Quero receber contatos.");
    const all = JSON.stringify(copy.sectionCopy).toLowerCase();
    expect(all).not.toMatch(/r\$|rua |segunda a sexta|anos de mercado|clientes satisfeitos/);
    expect(copy.sectionCopy.testimonials.lead).not.toContain("excelente");
    expect(copy.sectionCopy.team.lead).not.toContain("especialistas");
  });

  it("mantém prompts curtos informativos sem deixar as seções mudas", () => {
    const { copy } = make("Site da Floricultura Ipê para vender buquês.");
    expect(copy.sectionCopy.about.lead.length).toBeGreaterThan(30);
    expect(copy.sectionCopy.services.lead.length).toBeGreaterThan(30);
    expect(copy.sectionCopy.faq.lead.length).toBeGreaterThan(20);
  });
});