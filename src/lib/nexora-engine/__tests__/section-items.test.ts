import { describe, expect, it } from "vitest";
import { buildBriefing } from "../briefing";
import { buildCopyBrief } from "../copy-brief";
import { buildStrategy } from "../strategy";
import { buildSectionItems } from "../section-items";
import { setUserSourceOfTruth } from "../user-content";

function make(prompt: string) {
  setUserSourceOfTruth(prompt);
  const b = buildBriefing(prompt);
  const s = buildStrategy(b);
  const c = buildCopyBrief(b, s, "section-items-test");
  return buildSectionItems(b, s, c);
}

describe("conteúdo nativo por seção", () => {
  it("escreve serviços e benefícios sem inventar passos ausentes", () => {
    const items = make(
      [
        "Site para a padaria Casa do Sabor em Botafogo.",
        "Serviços: Pão artesanal R$ 18, Bolo de cenoura R$ 45.",
        "Diferenciais: fermentação natural.",
        "WhatsApp: (21) 98888-7766.",
        "Objetivo: receber pedidos pelo WhatsApp.",
      ].join("\n"),
    );

    expect(items.services.length).toBeGreaterThanOrEqual(2);
    expect(items.services[0]!.p.length).toBeGreaterThan(20);
    expect(items.pricing.length).toBeGreaterThanOrEqual(1);
    expect(items.process).toEqual([]);
    expect(items.faq.length).toBeGreaterThan(0);
    expect(items.faq.some((item) => /quanto custa/i.test(item.q))).toBe(true);
    expect(items.story).toContain("Casa do Sabor");
  });

  it("não inventa equipe nem preços ausentes", () => {
    const items = make("Site para a pet shop Pata Viva. Serviço: banho e tosa. Quero receber contatos.");
    expect(items.team).toEqual([]);
    expect(items.pricing).toEqual([]);
    expect(JSON.stringify(items)).not.toMatch(/Profissional 1|sob consulta|Informe o/);
  });
});
