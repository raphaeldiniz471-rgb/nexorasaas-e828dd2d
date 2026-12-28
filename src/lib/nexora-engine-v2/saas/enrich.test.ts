import { describe, it, expect } from "vitest";
import { enrichedPrompt, cleanBrief } from "./enrich";
describe("enriquecimento do pedido", () => {
  it("sem escopo mantém o pedido original", () => expect(enrichedPrompt("SaaS de clínica", "")).toBe("SaaS de clínica"));
  it("pedido do dono vem primeiro e prevalece", () => {
    const p = enrichedPrompt("SaaS de clínica", "Módulos: Agenda");
    expect(p.startsWith("SaaS de clínica")).toBe(true);
    expect(p).toContain("prevalece");
    expect(p).toContain("Módulos: Agenda");
  });
  it("remove HTML do escopo", () => expect(cleanBrief("<b>Agenda</b>")).toBe("Agenda"));
});
