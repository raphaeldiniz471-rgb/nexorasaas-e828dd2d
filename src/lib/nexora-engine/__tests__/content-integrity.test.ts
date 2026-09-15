/**
 * REGRESSÃO DE CONTEÚDO — os fatos do usuário são intocáveis, nada é inventado
 * e nenhum texto interno vaza para a página.
 */
import { describe, expect, it } from "vitest";
import {
  applyCompleteness,
  auditCompleteness,
  auditContractIntegrity,
  auditFactIntegrity,
  auditHtmlLeaks,
  buildArchitecture,
  buildBriefing,
  buildContentContract,
  buildCopyBrief,
  buildCtaPlan,
  buildStrategy,
  buildWithRepair,
  composeSite,
  generateDesignSystem,
  planAssets,
  runContentGates,
} from "../index";

function pipeline(prompt: string, seed = "s1", images: string[] = []) {
  const briefing = buildBriefing(prompt);
  const strategy = buildStrategy(briefing);
  const copy = buildCopyBrief(briefing, strategy, seed);
  const architecture = buildArchitecture(briefing, strategy, copy, seed);
  const design = generateDesignSystem(briefing, strategy, seed);
  const assets = planAssets({ architecture, design, userImages: images, searchImages: [], seed });
  const cta = buildCtaPlan(briefing, strategy);
  const contract = buildContentContract({ briefing, strategy, copy, architecture, design, assets });
  const tree0 = composeSite({ briefing, strategy, copy, architecture, design, assets, contract, cta, seed });
  const tree = applyCompleteness(tree0, auditCompleteness(tree0));
  const built = buildWithRepair({ tree, design, briefing, copy, contract, cta });
  const gates = runContentGates({ html: built.html, tree: built.tree, briefing, contract, design });
  return { briefing, strategy, copy, architecture, design, contract, cta, built, gates };
}

const BLACK_HOUSE = `Quero um site para a Black House Barbearia, em Belo Horizonte.
Serviços:
- Corte masculino — R$ 45
- Barba completa — R$ 35
- Corte + Barba — R$ 70
- Pezinho — R$ 15
Endereço: Rua dos Timbiras, 1200 - Lourdes, Belo Horizonte.
Horário: terça a sábado, das 9h às 20h.
WhatsApp: 31988887777. Objetivo: gerar agendamentos.`;

const MINIMO = "Quero um site para uma padaria em Santos.";

describe("Integridade de conteúdo — Black House", () => {
  const r = pipeline(BLACK_HOUSE);
  const html = r.built.html;

  it("lê os serviços com preço exatamente como informados", () => {
    expect(r.briefing.serviceFacts.map((s) => s.name)).toEqual(["Corte masculino", "Barba completa", "Corte + Barba", "Pezinho"]);
    expect(r.briefing.serviceFacts.map((s) => s.price)).toEqual(["R$ 45", "R$ 35", "R$ 70", "R$ 15"]);
  });

  it("mostra cada preço na página", () => {
    ["45", "35", "70", "15"].forEach((v) => expect(html).toContain(v));
  });

  it("preserva endereço e horário informados", () => {
    expect(r.briefing.addressLines.length).toBeGreaterThan(0);
    expect(r.briefing.hoursLines.length).toBeGreaterThan(0);
    expect(html.toLowerCase()).toContain("timbiras");
    expect(html).toMatch(/9h/);
  });

  it("não perde nenhum fato obrigatório no HTML final", () => {
    expect(auditFactIntegrity(html, r.briefing)).toHaveLength(0);
  });

  it("mantém o contrato fiel ao briefing", () => {
    expect(auditContractIntegrity(r.contract, r.briefing)).toHaveLength(0);
  });

  it("não inventa depoimento, equipe nem prêmio", () => {
    expect(html).not.toMatch(/data-section="testimonials"/);
    expect(html).not.toMatch(/data-section="team"/);
    expect(html).not.toMatch(/anos de mercado|premiad|melhor barbearia d/i);
  });

  it("usa o WhatsApp informado como destino dos botões", () => {
    expect(html).toContain("wa.me/5531988887777");
    expect(html).not.toMatch(/href="#"/);
  });

  it("não repete o botão principal em toda seção", () => {
    const primary = (html.match(/btn btn-primary/g) ?? []).length;
    expect(primary).toBeLessThanOrEqual(4);
  });

  it("não vaza texto interno nem placeholder", () => {
    expect(auditHtmlLeaks(html)).toHaveLength(0);
    // apenas o conteúdo visível: seletores CSS/JS podem legitimamente usar colchetes
    const visible = html
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<script[\s\S]*?<\/script>/gi, "");
    expect(visible).not.toMatch(/\[[^\]]{3,40}\]|não informado|lorem ipsum|undefined|\{\{/i);
  });


  it("passa nos gates de conteúdo críticos", () => {
    expect(r.gates.gates["FACT_QA"]?.ok).toBe(true);
    expect(r.gates.gates["CONTENT_QA"]?.ok).toBe(true);
  });
});

describe("Prompt mínimo — sem invenção", () => {
  const r = pipeline(MINIMO);
  const html = r.built.html;

  it("não cria preço, endereço, horário nem depoimento", () => {
    expect(html).not.toMatch(/R\$\s?\d/);
    expect(html).not.toMatch(/data-section="(testimonials|pricing|location|team)"/);
  });

  it("registra o que falta como pergunta, não como texto no site", () => {
    expect(r.contract.openQuestions.length).toBeGreaterThan(0);
    expect(html).not.toMatch(/informe seu|preencha aqui/i);
  });

  it("ainda entrega uma página completa e responsiva", () => {
    expect((html.match(/data-section=/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(html).toContain("@media (max-width:640px)");
  });
});
