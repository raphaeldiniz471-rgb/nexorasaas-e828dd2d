import { describe, expect, it } from "vitest";
import {
  applyCompleteness,
  auditCompleteness,
  auditRendered,
  buildArchitecture,
  buildBriefing,
  buildCopyBrief,
  buildStrategy,
  buildWithRepair,
  buildContentContract,
  buildCtaPlan,
  composeSite,
  fingerprintTokens,
  generateDesignSystem,
  jaccard,
  planAssets,
  scoreRun,
  auditCopyBrief,
  copyBriefIssues,
} from "../index";

function run(prompt: string, seed: string, images: string[] = []) {
  const briefing = buildBriefing(prompt);
  const strategy = buildStrategy(briefing);
  const copy = auditCopyBrief(buildCopyBrief(briefing, strategy, seed));
  const architecture = buildArchitecture(briefing, strategy, copy, seed);
  const design = generateDesignSystem(briefing, strategy, seed);
  const assets = planAssets({ architecture, design, userImages: images, searchImages: [], seed });
  const cta = buildCtaPlan(briefing, strategy);
  const contract = buildContentContract({ briefing, strategy, copy, architecture, design, assets });
  const tree0 = composeSite({ briefing, strategy, copy, architecture, design, assets, contract, cta, seed });
  const tree = applyCompleteness(tree0, auditCompleteness(tree0));
  const built = buildWithRepair({ tree, design, briefing, copy, contract, cta });
  const score = scoreRun({ qa: built.qa, tree: built.tree, briefing, copy, similarity: 0, copyIssues: copyBriefIssues(copy) });
  return { briefing, strategy, copy, architecture, design, assets, contract, cta, built, score };
}

const BARBER = "Quero um site para a barbearia Navalha de Ouro em Copacabana. Serviços: corte social, barba na toalha quente, combo corte+barba. Diferenciais: atendimento com hora marcada, ambiente reservado. Objetivo: gerar agendamentos pelo WhatsApp 21997002538. Público: homens de 25 a 45 anos que valorizam sofisticação.";
const CLINIC = "Site para a clínica odontológica Sorriso Vivo em Belo Horizonte. Serviços: clareamento, implante, ortodontia. Objetivo: gerar contato de novos pacientes. Tom acolhedor e confiável.";
const SAAS = "Landing page para um SaaS de gestão de estoque para pequenos mercados. Objetivo: gerar cadastros no teste grátis. Público: donos de mercado de bairro.";

describe("NEXORA GENERATIVE ENGINE V1", () => {
  it("extrai o briefing sem transformar inferência em fato", () => {
    const b = buildBriefing(BARBER);
    expect(b.niche).toBe("barbearia");
    expect(b.services.length).toBeGreaterThan(0);
    expect(b.factsProvided.some((f) => f.key === "services")).toBe(true);
    expect(b.factsMissing).not.toContain("services");
    expect(b.factsMissing).toContain("testimonials");
  });

  it("gera copy sem frases genéricas", () => {
    const r = run(BARBER, "p1");
    expect(copyBriefIssues(r.copy)).toHaveLength(0);
    expect(r.copy.headline.length).toBeGreaterThan(10);
  });

  it("renderiza HTML completo, responsivo e sem seção vazia", () => {
    const r = run(BARBER, "p1", ["https://img.test/1.jpg", "https://img.test/2.jpg", "https://img.test/3.jpg"]);
    const html = r.built.html;
    expect(html).toContain("<!DOCTYPE html>");
    expect((html.match(/<h1/g) ?? []).length).toBe(1);
    expect(html).toContain("max-width:640px");
    expect(html).toContain("min-height:48px");
    expect(r.built.qa.issues.filter((i) => i.severity === "critical")).toHaveLength(0);
    expect(r.built.qa.metrics.sections).toBeGreaterThanOrEqual(5);
  });

  it("não reserva uma segunda coluna quando a seção não possui mídia", () => {
    const r = run(CLINIC, "no-empty-media-column");
    expect(r.built.html).toContain(".split.single,.split:has(>:only-child){grid-template-columns:minmax(0,1fr)}");
    expect(r.built.html).toMatch(/class="split single(?: editorial)?"/);
  });

  it("renderiza serviços, FAQ e localização em largura total no celular", () => {
    const r = run(BARBER, "mobile-full-width", ["https://img.test/1.jpg", "https://img.test/2.jpg"]);
    expect(r.built.html).toContain('.sec-services :is(.grid,.bento,.showcase,.ed-list,.acc),.sec-faq .acc,.sec-location .split{display:grid;grid-template-columns:minmax(0,1fr);width:100%');
    expect(r.built.html).toContain('.sec-location .split-media{width:calc(100% + (var(--gutter) * 2));max-width:none');
  });

  it("mantém o FAQ móvel sem imagem e com perguntas retangulares de até duas linhas", () => {
    const r = run(BARBER, "mobile-faq-horizontal", ["https://img.test/1.jpg", "https://img.test/2.jpg"]);
    expect(r.built.html).toContain('.sec-faq :is(figure,picture,img,[class*="media"],[class*="image"]){display:none}');
    expect(r.built.html).toContain('.sec-faq details{display:block;width:100%;max-width:100%');
    expect(r.built.html).toContain('-webkit-line-clamp:2;line-clamp:2');
  });

  it("renderiza benefícios e passos como faixas horizontais no celular", () => {
    const r = run(BARBER, "mobile-horizontal-sections", ["https://img.test/1.jpg", "https://img.test/2.jpg"]);
    expect(r.built.html).toContain('.sec-benefits :is(.grid,.icons,.alt,.ribbon),.sec-process :is(.steps,.timeline,.numbered){display:grid;grid-template-columns:minmax(0,1fr)');
    expect(r.built.html).toContain('.sec-process :is(.steps,.timeline,.numbered)>li{display:grid;grid-template-columns:auto minmax(0,1fr)');
    expect(r.built.html).toContain('.sec-location h2{width:100%;max-width:none;line-height:1.08;text-align:left');
    expect(r.built.html).toContain('.sec-benefits :is(h3,p){display:-webkit-box;width:100%;max-width:none;line-height:1.35');
    expect(r.built.html).toContain('-webkit-line-clamp:2;line-clamp:2');
  });

  it("nunca inventa depoimento quando não há dado real", () => {
    const r = run(CLINIC, "p2");
    const html = r.built.html.toLowerCase();
    expect(html).not.toMatch(/"?\s*excelente atendimento.*"\s*—/);
    if (html.includes("depoimento")) expect(html).toContain("assim que forem enviados");
  });

  it("usa o WhatsApp informado como destino real do CTA", () => {
    const r = run(BARBER, "p1");
    expect(r.built.html).toContain("https://wa.me/");
  });

  it("produz projetos estruturalmente diferentes entre nichos", () => {
    const a = run(BARBER, "a");
    const b = run(CLINIC, "b");
    const c = run(SAAS, "c");
    const ta = fingerprintTokens(a.architecture, a.design, a.built.tree);
    const tb = fingerprintTokens(b.architecture, b.design, b.built.tree);
    const tc = fingerprintTokens(c.architecture, c.design, c.built.tree);
    expect(jaccard(ta, tb)).toBeLessThan(0.72);
    expect(jaccard(ta, tc)).toBeLessThan(0.72);
    expect(jaccard(tb, tc)).toBeLessThan(0.72);
  });

  it("é determinístico (mesma entrada = mesma saída)", () => {
    const a = run(BARBER, "same");
    const b = run(BARBER, "same");
    expect(a.built.html).toBe(b.built.html);
  });

  it("dá nota composta em nove dimensões", () => {
    const r = run(BARBER, "p1", ["https://img.test/1.jpg"]);
    expect(r.score.total).toBeGreaterThanOrEqual(60);
    expect(r.score.responsive).toBeGreaterThan(50);
    expect(Object.keys(r.score)).toHaveLength(10);
  });

  it("auditoria detecta página quebrada", () => {
    const r = run(BARBER, "p1");
    const qa = auditRendered("<html><body><div>oi</div></body></html>", r.built.tree, r.design);
    expect(qa.ok).toBe(false);
    expect(qa.issues.some((i) => i.code === "NO_H1")).toBe(true);
  });
});
