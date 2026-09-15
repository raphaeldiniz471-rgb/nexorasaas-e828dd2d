import { describe, expect, it } from "vitest";
import { checkContentPreservation, collectUserContent, enforceContentPreservation } from "../content-preservation";
import { extractRequirements } from "../requirements";
import { buildBriefing } from "../briefing";
import { setUserSourceOfTruth } from "../user-content";
import { isPublishable } from "../sanitizer";
import { parseExplicitCtas, parseMenuCategories, parsePeople, parseReservations } from "../facts-rich";

const servicesPrompt = (n: number) =>
  `Site da Barbearia Atlas.\nServiços:\n${Array.from({ length: n }, (_, i) => `- Serviço ${i + 1} — R$ ${10 + i}`).join("\n")}`;

const emptyHtml = "<html><body><main><h1>Site</h1></main></body></html>";

describe("limites de extração removidos", () => {
  it.each([5, 20, 50])("preserva %i serviços", (n) => {
    const req = extractRequirements(servicesPrompt(n));
    expect(req.services.length).toBeGreaterThanOrEqual(n);
    expect(buildBriefing(servicesPrompt(n)).serviceFacts.length).toBeGreaterThanOrEqual(n);
  });

  it("preserva muitos diferenciais", () => {
    const prompt = `Diferenciais:\n${Array.from({ length: 15 }, (_, i) => `- Diferencial número ${i + 1} do negócio`).join("\n")}`;
    expect(buildBriefing(prompt).differentials.length).toBe(15);
  });

  it("preserva muitos depoimentos", () => {
    const prompt = `Depoimentos:\n${Array.from({ length: 9 }, (_, i) => `- "Atendimento excelente número ${i + 1}" — Cliente ${i + 1}`).join("\n")}`;
    expect(buildBriefing(prompt).testimonials.length).toBe(9);
  });

  it("preserva muitos links", () => {
    const prompt = `Links: ${Array.from({ length: 30 }, (_, i) => `https://exemplo${i}.com`).join(" ")}`;
    expect(extractRequirements(prompt).links.length).toBe(30);
  });
});

describe("conteúdo do usuário nunca é descartado", () => {
  it("frase curta do usuário é publicável", () => {
    setUserSourceOfTruth("Atendimento rápido e de confiança.");
    expect(isPublishable("Atendimento rápido e de confiança.", { kind: "body" })).toBe(true);
    setUserSourceOfTruth("");
  });

  it("frase genérica inventada pelo motor continua reprovada", () => {
    setUserSourceOfTruth("Barbearia Atlas em Copacabana");
    expect(isPublishable("Qualidade que você merece", { kind: "body" })).toBe(false);
    setUserSourceOfTruth("");
  });
});

describe("CONTENT_PRESERVATION_CHECK", () => {
  const prompt = [
    "Site da Barbearia Atlas.",
    "Serviços: Corte R$ 45, Barba R$ 30, Combo R$ 65",
    "WhatsApp: (21) 99999-8888",
    "E-mail: contato@atlas.com",
    "Endereço: Rua Barata Ribeiro, 200",
    "Horários: segunda a sexta 9h às 20h",
    "Links: https://instagram.com/atlas",
    "CTA principal: Agendar horário",
  ].join("\n");

  it("detecta perdas e reincorpora", () => {
    const before = checkContentPreservation(emptyHtml, prompt);
    expect(before.ok).toBe(false);
    expect(before.missing.length).toBeGreaterThan(3);

    const after = enforceContentPreservation(emptyHtml, prompt);
    expect(after.report.coverage).toBeGreaterThan(before.coverage);
    expect(after.html).toContain("Corte");
    expect(after.html).toContain("contato@atlas.com");
    expect(after.html).toContain("Rua Barata Ribeiro, 200");
  });

  it("prompt curto não gera falso positivo", () => {
    const short = "Quero um site para minha loja";
    expect(checkContentPreservation(emptyHtml, short).missing.length).toBe(0);
  });

  it("não preserva instrução de paleta como conteúdo comercial", () => {
    const prompt = "Serviços: corte R$ 45, barba R$ 35. Use preto e dourado.";
    const items = collectUserContent(prompt);
    expect(items.some((item) => /preto|dourado/i.test(item.value))).toBe(false);
  });

  it("prompt longo com 50 serviços é recuperável no fallback", () => {
    const long = servicesPrompt(50);
    expect(collectUserContent(long).length).toBeGreaterThan(50);
    const out = enforceContentPreservation(emptyHtml, long);
    expect(out.html).toContain("Serviço 50");
    expect(out.report.coverage).toBeGreaterThan(0.9);
  });

  it("não duplica o que já está no site", () => {
    const html = `<html><body><main><h2>Serviços</h2><p>Corte R$ 45</p></main></body></html>`;
    const out = enforceContentPreservation(html, "Serviços: Corte R$ 45");
    expect(out.html.match(/Corte/g)?.length).toBe(1);
  });
});

describe("prompt extenso permanece estruturado", () => {
  const prompt = `CARDÁPIO\nENTRADAS\nCroqueta de Costela\nCostela bovina e ervas.\nR$ 32\nPRINCIPAIS\nFilé da Casa\nPurê de mandioquinha e legumes.\nR$ 79\nCHEF\nChef Gabriel Andrade\n“Respeito a origem de cada ingrediente.”\nRESERVAS\nAlmoço\n12:00 — 15:00\nBotão:\nRESERVAR PELO WHATSAPP\nAbrir o WhatsApp com a mensagem:\n“Olá! Gostaria de reservar uma mesa.”`;

  it("preserva cada entidade explícita sem achatar categorias", () => {
    expect(parseMenuCategories(prompt).flatMap((category) => category.items)).toHaveLength(2);
    expect(parsePeople(prompt)[0]?.name).toBe("Gabriel Andrade");
    expect(parseReservations(prompt)[0]?.schedule).toBe("12:00 — 15:00");
    expect(parseExplicitCtas(prompt).some((cta) => cta.message === "Olá! Gostaria de reservar uma mesa.")).toBe(true);
  });
});
