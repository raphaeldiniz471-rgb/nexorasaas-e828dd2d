/**
 * REGRESSÃO — MOTOR DE EXECUÇÃO DE BRIEFINGS.
 * Cada briefing precisa virar implementação fiel: conteúdo, estrutura,
 * direção de arte com consequência real, mobile com composição própria,
 * intenção comercial alcançável — validado no HTML final, não no plano.
 */
import { describe, expect, it } from "vitest";
import { runGenerativeEngine } from "../orchestrator.server";
import { extractArtDirection } from "../art-direction";
import { auditIntentFidelity } from "../intent-fidelity";

const run = (prompt: string, id = "test-project") =>
  runGenerativeEngine({ projectId: id, prompt, priors: [], persist: false });

const BRIEFINGS: Array<{ name: string; prompt: string; expect: string[] }> = [
  {
    name: "barbearia premium",
    prompt:
      'Site premium e cinematográfico para a BARBEARIA NORTE, preto e dourado. Serviços: Corte R$50, Barba R$40. WhatsApp 21999998888. Endereço: Rua A, 100 — Rio de Janeiro. CTA "AGENDAR HORÁRIO". Seções: sobre, serviços, galeria, depoimentos, contato.',
    expect: ["BARBEARIA NORTE", "R$50"],
  },
  {
    name: "restaurante sofisticado",
    prompt:
      "Site sofisticado e editorial para o restaurante CASA LUME. Cardápio: Risoto de funghi R$78, Polvo grelhado R$96. Reservas pelo telefone 1133224455. Seções: sobre, cardápio, galeria, contato.",
    expect: ["CASA LUME", "R$78"],
  },
  {
    name: "petshop",
    prompt:
      "Site acolhedor para o PETSHOP AMIGO FIEL com banho e tosa R$60, consulta veterinária R$120 e WhatsApp 11988887777. Objetivo: gerar agendamentos.",
    expect: ["AMIGO FIEL", "R$60"],
  },
  {
    name: "salão de beleza",
    prompt:
      "Site minimalista para o SALÃO LUME BEAUTY. Serviços: Escova R$70, Coloração R$220. Telefone 1140028922. Quero que as clientes agendem pelo WhatsApp.",
    expect: ["LUME BEAUTY", "R$220"],
  },
  {
    name: "loja",
    prompt:
      "Loja online LOJA VERTA de tênis: Tênis Runner R$399 (link https://loja.exemplo/runner), Tênis Trail R$459. Objetivo: vender. Seções: produtos, benefícios, depoimentos, contato.",
    expect: ["LOJA VERTA", "R$399"],
  },
  {
    name: "landing saas",
    prompt:
      "Landing page moderna e tecnológica do SaaS FLOWDESK para gestão de times. Planos: Starter R$49/mês, Pro R$99/mês. Objetivo: gerar cadastros no teste grátis.",
    expect: ["FLOWDESK", "R$49"],
  },
  {
    name: "institucional",
    prompt:
      "Site institucional da CONSTRUTORA ARAL, atuando em Belo Horizonte desde 1998. Seções: sobre, serviços, projetos, contato. Telefone 3132114500.",
    expect: ["ARAL", "Belo Horizonte"],
  },
  {
    name: "briefing curto",
    prompt: "Site para a pizzaria DON PEPE em Curitiba.",
    expect: ["DON PEPE"],
  },
  {
    name: "briefing com restrições",
    prompt:
      "Site para a clínica ODONTO VIVA. NÃO use depoimentos, NÃO invente preços e NÃO coloque galeria. Telefone 4133445566. Seções: sobre, tratamentos, contato.",
    expect: ["ODONTO VIVA"],
  },
  {
    name: "forte direção artística",
    prompt:
      "Site luxuoso, dark, assimétrico e cinematográfico para o estúdio de tatuagem INK NOIR, com hero de imagem grande e galeria editorial. WhatsApp 11955554444.",
    expect: ["INK NOIR"],
  },
];

describe("motor de execução de briefings", () => {
  it("extrai direção de arte com consequências (não apenas tags)", () => {
    const ad = extractArtDirection("site premium, cinematográfico, dark e assimétrico");
    expect(ad.traits).toContain("premium");
    expect(ad.traits).toContain("cinematic");
    expect(ad.traits).toContain("asymmetric");
    expect(ad.heroMedia).toBe("dominant");
    expect(ad.heroVariant).toBe("full-bleed");
    expect(ad.whitespace).toBeGreaterThan(1);
    expect(ad.decisions.length).toBeGreaterThan(2);
  });

  it("minimalista reduz densidade e não vira hero dominante", () => {
    const ad = extractArtDirection("quero um site minimalista e clean");
    expect(ad.traits).toContain("minimal");
    expect(ad.heroMedia).toBe("supporting");
    expect(ad.density).toBe("spacious");
  });

  for (const b of BRIEFINGS) {
    it(`entrega fiel: ${b.name}`, async () => {
      const out = await run(b.prompt, `t-${b.name.replace(/\s+/g, "-")}`);

      // pedido integral preservado
      expect(out.originalUserPrompt).toBe(b.prompt);
      expect(out.canonicalBrief?.originalPrompt).toBe(b.prompt);

      // conteúdo explícito do cliente presente
      const flat = out.html.replace(/R\$\s+/g, "R$");
      for (const token of b.expect) expect(flat).toContain(token.replace(/R\$\s+/g, "R$"));

      // mobile com composição própria + CTA alcançável
      expect(out.html).toContain('id="nexora-mobile-composition"');
      expect(out.mobilePlan?.order.length ?? 0).toBeGreaterThan(2);

      // intenção validada no HTML final
      expect(out.intentFidelity?.ok).toBe(true);
      expect(out.intentFidelity?.scores.total ?? 0).toBeGreaterThanOrEqual(80);
    }, 30000);
  }

  it("direção de arte pedida aparece no artefato final", async () => {
    const out = await run(
      "Site cinematográfico e premium para a BARBEARIA NORTE, preto e dourado, hero com imagem grande. WhatsApp 21999998888.",
      "t-art",
    );
    expect(out.html).toContain('id="nexora-art-direction"');
    expect(out.html).toContain("data-art-direction");
    expect(out.artDirection?.heroMedia).toBe("dominant");
  }, 30000);

  it("validador reprova promessa visual sem consequência (anti fake compliance)", () => {
    const art = extractArtDirection("hero cinematográfico com imagem grande");
    const report = auditIntentFidelity({
      html: '<html><head></head><body><section data-section="hero"><img src="a.jpg" alt="a"><h1>Oi</h1></section></body></html>',
      art,
      mobile: { version: "NGE_MOBILE_V1", order: ["hero"], collapsed: [], stickyCta: null, reasons: [] },
      facts: [],
      sections: ["hero"],
      ctaHref: "",
    });
    expect(report.ok).toBe(false);
    expect(report.issues.map((i) => i.req)).toContain("REQ-AD-02");
    expect(report.scores.visual).toBeLessThan(100);
  });

  it("preserva literalmente as frases entre aspas escritas pelo cliente", async () => {
    const out = await run(
      [
        "Site premium e cinematográfico para a BLACK CROWN BARBERSHOP, preto e dourado.",
        'HERO: título "BLACK CROWN", subtítulo "Seu estilo começa aqui.", botão "AGENDAR HORÁRIO".',
        'SOBRE: "Mais do que um corte. Uma experiência."',
        "SERVIÇOS: Corte Masculino R$45, Corte + Barba R$70.",
        'CTA FINAL: "Seu próximo corte começa aqui." com "AGENDAR MEU HORÁRIO".',
        "WhatsApp 21999998888.",
      ].join("\n"),
      "t-literal",
    );
    for (const phrase of ["Seu estilo começa aqui", "Mais do que um corte", "Seu próximo corte começa aqui"]) {
      expect(out.html).toContain(phrase);
    }
    // "SERVIÇOS" sem cardápio permanece seção de serviços (não bloco de menu)
    expect(out.html).toContain('data-section="services"');
  }, 30000);
});
