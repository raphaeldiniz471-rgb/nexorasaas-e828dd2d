import { describe, it, expect } from "vitest";
import { buildSourceOfTruth, colorToHex, normalizeSectionKey, resolve } from "../source-of-truth";

const P =
  'Crie um site para a Barbearia Dom Rocco. Título principal: "Estilo que fica". ' +
  "Fundo preto, títulos dourados, fonte Playfair Display e fonte de corpo Inter. " +
  "Botão principal: Agendar agora. WhatsApp 11988887777. " +
  "Serviços: Corte R$ 60; Barba R$ 40. Quero seção de depoimentos e galeria. Sem preços genéricos.";

describe("source of truth", () => {
  it("preserva o prompt original sem resumo", () => {
    expect(buildSourceOfTruth(P).userPrompt).toBe(P);
  });

  it("captura título explícito", () => {
    const sot = buildSourceOfTruth(P);
    expect(sot.explicitRequirements.titles.join(" ")).toContain("Estilo que fica");
  });

  it("captura CTA explícito", () => {
    expect(buildSourceOfTruth(P).explicitRequirements.ctas.join(" ")).toMatch(/Agendar agora/i);
  });

  it("captura cores por papel", () => {
    const d = buildSourceOfTruth(P).design;
    expect(d.background).toBe("#000000");
    expect(d.heading).toBe("#d4af37");
  });

  it("captura fontes de título e corpo", () => {
    const d = buildSourceOfTruth(P).design;
    expect(d.fontDisplay).toMatch(/Playfair/i);
    expect(d.fontBody).toBe("Inter");
  });

  it("captura contatos e serviços", () => {
    const sot = buildSourceOfTruth(P);
    expect(sot.explicitRequirements.contactInfo.join(" ")).toContain("11988887777");
    expect(sot.explicitRequirements.features.length).toBeGreaterThan(0);
  });

  it("captura seções pedidas", () => {
    const s = buildSourceOfTruth(P).explicitRequirements.sections;
    expect(s).toContain("testimonials");
    expect(s).not.toContain("gallery");
  });

  it("usuário vence o sistema e registra conflito", () => {
    const sot = buildSourceOfTruth(P);
    expect(resolve(sot, "color.background", "#000000", "#ffffff")).toBe("#000000");
    expect(sot.conflicts[0]?.resolution).toBe("USER_WINS");
  });

  it("sem valor do usuário, o sistema decide e marca como inferido", () => {
    const sot = buildSourceOfTruth("site simples");
    expect(resolve(sot, "mode", null, "light")).toBe("light");
    expect(sot.inferredRequirements["mode"]).toBe("light");
  });

  it("normaliza sinônimos de seção", () => {
    expect(normalizeSectionKey("nossos trabalhos")).toBe("gallery");
    expect(normalizeSectionKey("o que dizem os clientes")).toBe("testimonials");
    expect(colorToHex("#0f0")).toBe("#00ff00");
  });
});
