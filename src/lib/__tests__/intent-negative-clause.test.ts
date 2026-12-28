import { describe, expect, it } from "vitest";
import { classifyProjectIntent, requiresDiscoveryInterview } from "../project-intent-classifier";

const BARBER = `Crie um site completo e profissional para uma barbearia premium chamada Corte Nobre Barber Club.
Não use:
- layout padrão de SaaS;
- excesso de cards;
Inclua duração e preço de forma elegante, sem transformar a seção em cards SaaS.`;

describe("INTENT_GATE_V39_3 — polaridade de cláusula", () => {
  it("menção negativa a SaaS não transforma site em SaaS", () => {
    expect(classifyProjectIntent(BARBER)).toBe("website");
    expect(requiresDiscoveryInterview(BARBER)).toBe(false);
  });

  it("pedido real de SaaS continua sendo SaaS", () => {
    expect(classifyProjectIntent("Crie um SaaS de gestão para clínicas")).toBe("saas");
  });

  it("pedido de aplicativo continua application", () => {
    expect(classifyProjectIntent("Crie um aplicativo de lista de tarefas")).toBe("application");
  });

  it("negar aplicativo não vira application", () => {
    expect(classifyProjectIntent("Crie um site institucional, não um aplicativo")).toBe("website");
  });
});
