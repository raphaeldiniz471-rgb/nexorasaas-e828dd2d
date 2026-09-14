/**
 * REGRESSÃO OBRIGATÓRIA — BLACK CROWN BARBERSHOP.
 * O briefing do cliente precisa virar especificação verificável, com
 * quantidades, seções e conteúdo explícito preservados.
 */
import { describe, expect, it } from "vitest";
import { buildRequirementGraph, setRequirementGraph } from "../requirement-graph";
import {
  buildSpecification,
  enforceSpecification,
  extractQuantities,
  repairSpecification,
  specificationPasses,
  specDirective,
  traceSpecification,
} from "../specification";
import { parseHours, parseProcess, parseTeam, parseTestimonials } from "../facts";

const PROMPT = `Crie um site para a BLACK CROWN BARBERSHOP.
HERO: título "BLACK CROWN", subtítulo "Seu estilo começa aqui.", botões "AGENDAR HORÁRIO" e "CONHECER SERVIÇOS", nota 4.9/5 e +2.000 clientes atendidos.
SOBRE: "Mais do que um corte. Uma experiência."
SERVIÇOS (6 serviços): Corte Masculino R$45, Corte + Barba R$70, Barba Premium R$35, Corte Infantil R$35, Sobrancelha R$20, Combo Black Crown R$85.
BARBEIROS (3 barbeiros): Lucas Almeida, Rafael Costa, Matheus Silva.
GALERIA, DEPOIMENTOS (4 depoimentos), FAQ, LOCALIZAÇÃO: Rua das Palmeiras, 250, Centro — Rio de Janeiro/RJ.
CTA FINAL: "Seu próximo corte começa aqui." com "AGENDAR MEU HORÁRIO" e "FALAR NO WHATSAPP".`;

const COMPLETE_PROMPT = `Crie um site premium para a BLACK CROWN BARBERSHOP.
BARBEIROS (3 barbeiros):
Lucas Almeida
Especialista em cortes clássicos e degradê
Rafael Costa
Especialista em barba e visagismo
Matheus Silva
Especialista em cortes modernos
EXPERIÊNCIA:
1 — Escolha o serviço
Veja todos os serviços e valores.
2 — Agende seu horário
Escolha o melhor dia.
3 — Viva a experiência
Chegue e aproveite.
DEPOIMENTOS (4 depoimentos):
“Atendimento impecável.” — João Martins
“Melhor barbearia da cidade.” — Pedro Alves
“Ambiente premium.” — Carlos Lima
“Sempre saio satisfeito.” — Bruno Rocha
HORÁRIOS:
Segunda a sexta: 09:00 — 20:00
Sábado: 09:00 — 18:00
Domingo: Fechado
WHATSAPP:
Mensagem: “Olá, quero agendar um horário na Black Crown.”`;

describe("BLACK CROWN — especificação verificável", () => {
  const graph = buildRequirementGraph(PROMPT);
  const spec = buildSpecification(graph);

  it("preserva o prompt original integralmente", () => {
    expect(spec.originalPrompt).toBe(PROMPT);
  });

  it("numera requisitos como REQ-001, REQ-002 …", () => {
    expect(spec.items[0]?.id).toBe("REQ-001");
    expect(spec.items.length).toBeGreaterThan(3);
  });

  it("extrai as quantidades exigidas pelo cliente", () => {
    const q = extractQuantities(PROMPT);
    expect(q.services).toBe(6);
    expect(q.team).toBe(3);
    expect(q.testimonials).toBe(4);
  });

  it("preserva estruturas críticas do briefing completo", () => {
    expect(parseTeam(COMPLETE_PROMPT)).toEqual(expect.arrayContaining([
      expect.stringContaining("Lucas Almeida"),
      expect.stringContaining("Rafael Costa"),
      expect.stringContaining("Matheus Silva"),
    ]));
    expect(parseProcess(COMPLETE_PROMPT)).toHaveLength(3);
    expect(parseTestimonials(COMPLETE_PROMPT)).toHaveLength(4);
    expect(parseHours(COMPLETE_PROMPT)).toEqual(expect.arrayContaining([expect.stringMatching(/Domingo.*Fechado/i)]));
    const completeSpec = buildSpecification(buildRequirementGraph(COMPLETE_PROMPT));
    expect(completeSpec.items.some((item) => item.value.includes("Olá, quero agendar"))).toBe(true);
  });

  it("a diretiva trata REQUIRED como implementação obrigatória", () => {
    const d = specDirective(spec);
    expect(d).toContain("ESPECIFICAÇÃO VERIFICÁVEL");
    expect(d).toContain("REQUIRED = obrigatório");
    expect(d).toContain("QUANTIDADES EXIGIDAS");
  });

  it("detecta requisito ausente no HTML gerado", () => {
    const html = `<section data-section="hero"><h1>BLACK CROWN</h1></section><footer data-section="footer"></footer>`;
    const trace = traceSpecification(spec, html);
    expect(trace.score.total).toBeLessThan(100);
    expect(trace.rows.some((r) => r.implementedIn === "hero")).toBe(true);
    expect(trace.quantityGaps).toEqual(expect.arrayContaining([
      expect.objectContaining({ target: "services", expected: 6, found: 0 }),
      expect.objectContaining({ target: "team", expected: 3, found: 0 }),
      expect.objectContaining({ target: "testimonials", expected: 4, found: 0 }),
    ]));
  });

  it("só aprova entrega com conteúdo e cardinalidades completas", () => {
    const items = [
      "Corte Masculino R$45",
      "Corte + Barba R$70",
      "Barba Premium R$35",
      "Corte Infantil R$35",
      "Sobrancelha R$20",
      "Combo Black Crown R$85",
    ].map((item) => `<article><h3>${item}</h3></article>`).join("");
    const people = ["Lucas Almeida", "Rafael Costa", "Matheus Silva"].map((name) => `<article><h3>${name}</h3></article>`).join("");
    const testimonials = Array.from({ length: 4 }, (_, i) => `<blockquote>Depoimento ${i + 1}</blockquote>`).join("");
    const html = `<section data-section="hero"><h1>BLACK CROWN</h1><p>Seu estilo começa aqui.</p><a href="#servicos">CONHECER SERVIÇOS</a><a href="#contato">AGENDAR HORÁRIO</a><p>4.9/5 · +2.000 clientes atendidos</p></section>
      <section data-section="about"><h2>Mais do que um corte. Uma experiência.</h2></section>
      <section data-section="services">${items}</section>
      <section data-section="team">${people}</section><section data-section="gallery"><figure><img src="foto.jpg"></figure></section>
      <section data-section="testimonials">${testimonials}</section><section data-section="faq"><details><summary>Dúvida</summary></details></section>
      <section data-section="location">Rua das Palmeiras, 250, Centro — Rio de Janeiro/RJ.</section>
      <section data-section="cta"><h2>Seu próximo corte começa aqui.</h2><a href="#">AGENDAR MEU HORÁRIO</a><a href="#">FALAR NO WHATSAPP</a></section>`;
    expect(specificationPasses(traceSpecification(spec, html))).toBe(true);
  });

  it("autocorreção reinjeta o requisito ausente sem inventar conteúdo", () => {
    const html = `<section data-section="hero"><h1>BLACK CROWN</h1></section><footer data-section="footer"></footer>`;
    const trace = traceSpecification(spec, html);
    if (!trace.missingRequired.length) return;
    const fixed = repairSpecification(html, trace.missingRequired);
    expect(fixed.injected.length).toBeGreaterThan(0);
    const after = traceSpecification(spec, fixed.html);
    expect(after.score.total).toBeGreaterThanOrEqual(trace.score.total);
    for (const item of trace.missingRequired) {
      if (item.type === "SECTION" || item.type === "PROHIBITION" || item.type === "SECTION_ORDER") continue;
      expect(fixed.html).toContain(item.id);
    }
  });
});

describe("portão blindado de fidelidade", () => {
  it("cria seção pedida e ausente em vez de bloquear a entrega", () => {
    const prompt =
      "Site para a Barbearia BLACK CROWN com seções: sobre, serviços, equipe, depoimentos, galeria, contato.";
    const spec = buildSpecification(setRequirementGraph(buildRequirementGraph(prompt)));
    const html = `<main><section data-section="hero"><h1>BLACK CROWN</h1></section><footer data-section="footer"><p>Contato</p></footer></main>`;
    const out = enforceSpecification(html, spec, "test");
    expect(out.blocked).toBe(false);
    for (const key of ["about", "services", "team", "testimonials", "gallery"]) {
      expect(out.html).toContain(`data-section="${key}"`);
    }
  });
});
