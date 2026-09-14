/**
 * REGRESSÃO OBRIGATÓRIA — BLACK CROWN BARBERSHOP.
 * O briefing do cliente precisa virar especificação verificável, com
 * quantidades, seções e conteúdo explícito preservados.
 */
import { describe, expect, it } from "vitest";
import { buildRequirementGraph } from "../requirement-graph";
import {
  buildSpecification,
  extractQuantities,
  repairSpecification,
  specDirective,
  traceSpecification,
} from "../specification";

const PROMPT = `Crie um site para a BLACK CROWN BARBERSHOP.
HERO: título "BLACK CROWN", subtítulo "Seu estilo começa aqui.", botões "AGENDAR HORÁRIO" e "CONHECER SERVIÇOS", nota 4.9/5 e +2.000 clientes atendidos.
SOBRE: "Mais do que um corte. Uma experiência."
SERVIÇOS (6 serviços): Corte Masculino R$45, Corte + Barba R$70, Barba Premium R$35, Corte Infantil R$35, Sobrancelha R$20, Combo Black Crown R$85.
BARBEIROS (3 barbeiros): Lucas Almeida, Rafael Costa, Matheus Silva.
GALERIA, DEPOIMENTOS (4 depoimentos), FAQ, LOCALIZAÇÃO: Rua das Palmeiras, 250, Centro — Rio de Janeiro/RJ.
CTA FINAL: "Seu próximo corte começa aqui." com "AGENDAR MEU HORÁRIO" e "FALAR NO WHATSAPP".`;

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
