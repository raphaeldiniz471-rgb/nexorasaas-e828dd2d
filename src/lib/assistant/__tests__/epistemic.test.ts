import { describe, expect, it } from "vitest";
import { evaluateEvidence, implausibility, interpretQuery, renderVerdict, type EvidenceHit } from "../epistemic";

const h = (domain: string, tier: 1 | 2 | 3 | 4 | 5, snippet: string): EvidenceHit => ({ title: domain, url: `https://${domain}/x`, domain, tier, snippet });

describe("interpretação", () => {
  it("preserva o assunto completo sem cortar qualificadores", () => {
    expect(interpretQuery("Quero entender a fundo a dinâmica da taxa Selic no Brasil").topic).toBe("dinâmica da taxa Selic no Brasil");
  });
  it("detecta pergunta numérica e atual", () => {
    const q = interpretQuery("Qual é a taxa Selic hoje?");
    expect(q.kind).toBe("numero");
    expect(q.wantsCurrent).toBe(true);
    expect(q.topic).toBe("taxa Selic hoje");
  });
});

describe("plausibilidade", () => {
  it("rejeita percentual acima de 100%", () => {
    expect(implausibility("A taxa de desemprego chegou a 140% no país.")).toBe("percentual acima de 100%");
  });
  it("rejeita evento passado com data futura", () => {
    expect(implausibility("A empresa foi fundada em 2099 por dois sócios.", new Date("2026-10-10"))).toBe("evento passado com data futura");
  });
  it("aceita frase normal", () => {
    expect(implausibility("A taxa Selic está em 10,75% ao ano segundo o Banco Central.")).toBeNull();
  });
});

describe("triangulação", () => {
  it("confirma com fonte oficial e corrige valor divergente pelo consenso", () => {
    const v = evaluateEvidence("taxa Selic", [
      h("bcb.gov.br", 1, "A taxa Selic está em 10,75% ao ano, definida pelo Copom do Banco Central."),
      h("g1.globo.com", 3, "A taxa Selic está em 10,75% ao ano após reunião do Copom nesta semana."),
      h("blogqualquer.com", 4, "A taxa Selic está em 15,5% ao ano segundo analistas do blog."),
    ]);
    expect(v.status).toBe("confirmed");
    expect(v.claims[0]!.text).toContain("10,75%");
    expect(v.claims.some((c) => c.text.includes("15,5%"))).toBe(false);
    expect(v.rejected.some((r) => r.domain === "blogqualquer.com")).toBe(true);
  });
  it("ignora redes sociais como fato", () => {
    const v = evaluateEvidence("vacina", [h("reddit.com", 5, "A vacina contém microchips de rastreamento segundo usuários.")]);
    expect(v.status).toBe("insufficient");
    expect(renderVerdict(v)).toContain("não encontrei confirmação");
  });
  it("fonte fraca isolada não basta", () => {
    const v = evaluateEvidence("cidade x", [h("sitealeatorio.com", 4, "A cidade x tem a maior ponte do mundo construída em pedra.")]);
    expect(v.status).toBe("insufficient");
  });
  it("descarta frases fora do assunto", () => {
    const v = evaluateEvidence("taxa Selic", [h("bcb.gov.br", 1, "O clima no litoral estará ensolarado durante todo o fim de semana.")]);
    expect(v.claims).toHaveLength(0);
  });
});
