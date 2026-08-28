import { describe, expect, it } from "bun:test";
import { requiresDiscoveryInterview, classifyProjectIntent } from "../project-intent-classifier";

describe("site flow", () => {
  it("site institucional -> website", () => {
    expect(classifyProjectIntent("Crie um site institucional")).toBe("website");
    expect(requiresDiscoveryInterview("Crie um site institucional")).toBe(false);
  });

  it("SaaS -> entrevista obrigatória", () => {
    expect(requiresDiscoveryInterview("Crie um SaaS de gestão")).toBe(true);
  });

  it("Application -> entrevista bypass", () => {
    expect(requiresDiscoveryInterview("Crie um aplicativo de academia")).toBe(false);
  });
});

describe("prompt longo de site nunca abre entrevista de SaaS", () => {
  it("barbearia com agendamento, planos e painel continua site", () => {
    const p = `PROMPT — SITE PREMIUM PARA BARBEARIA
Crie um site completo para uma barbearia moderna, com foco em agendamento pelo WhatsApp.
Mostre os planos de assinatura e um painel de horários.`;
    expect(classifyProjectIntent(p)).toBe("website");
    expect(requiresDiscoveryInterview(p)).toBe(false);
  });
});
