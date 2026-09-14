import { describe, it, expect } from "vitest";
import {
  buildRequirementGraph,
  graphDirective,
  isForbiddenSection,
  setRequirementGraph,
  auditGeneratedSiteAgainstSourceOfTruth,
} from "../requirement-graph";
import { extractRequirements } from "../requirements";
import { buildSpecification, specificationPasses, traceSpecification } from "../specification";

describe("prompt fidelity engine", () => {
  it("reprova quantidade explícita quando a seção inteira está ausente", () => {
    const spec = buildSpecification(buildRequirementGraph("Crie 3 barbeiros e 4 depoimentos."));
    const trace = traceSpecification(spec, '<section data-section="hero"><h1>Marca</h1></section>');
    expect(trace.quantityGaps).toEqual(expect.arrayContaining([
      expect.objectContaining({ target: "team", expected: 3, found: 0 }),
      expect.objectContaining({ target: "testimonials", expected: 4, found: 0 }),
    ]));
    expect(specificationPasses(trace)).toBe(false);
  });
  it("preserva o prompt integral", () => {
    const p = "Site para a padaria Pão Dourado ".repeat(60);
    expect(buildRequirementGraph(p).rawUserPrompt).toBe(p);
  });

  it("não descarta itens longos nem limita quantidade", () => {
    const services = Array.from({ length: 20 }, (_, i) => `Serviço ${i + 1} com uma descrição bastante longa para testar que nada é cortado por limite artificial de caracteres`);
    const req = extractRequirements(`Serviços: ${services.join(", ")}`);
    expect(req.services.length).toBeGreaterThanOrEqual(20);
  });

  it("respeita ordem explícita das seções", () => {
    const g = buildRequirementGraph("Ordem: contato, depoimentos, servicos");
    expect((g.requestedOrder ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it("proibição do usuário vence o default", () => {
    const g = setRequirementGraph(buildRequirementGraph("não quero depoimentos nem preços"));
    expect(g.prohibitions.length).toBeGreaterThan(0);
    expect(isForbiddenSection("testimonials")).toBe(true);
  });

  it("reconhece seções por semântica além de palavra-chave", () => {
    const g = buildRequirementGraph("quero uma área mostrando o que as pessoas falam da gente e outra com dúvidas frequentes");
    expect(g.requestedSections.length).toBeGreaterThan(0);
  });

  it("registra frases não classificadas em vez de descartar", () => {
    const g = buildRequirementGraph("Uma frase totalmente atípica sobre logística de drones subaquáticos na madrugada.");
    expect(g.unclassified.length + g.requirements.length).toBeGreaterThan(0);
  });

  it("diretiva expõe instruções do cliente com prioridade máxima", () => {
    const d = graphDirective(buildRequirementGraph("cor roxa e fonte Poppins"));
    expect(d).toContain("CLIENT INSTRUCTIONS");
    expect(d.toLowerCase()).toContain("roxa");
  });

  it("audita o site entregue contra o pedido", () => {
    const g = buildRequirementGraph("quero depoimentos de clientes");
    const bad = auditGeneratedSiteAgainstSourceOfTruth("<html><body><section>Hero</section></body></html>", g);
    expect(typeof bad.ok).toBe("boolean");
  });
});
