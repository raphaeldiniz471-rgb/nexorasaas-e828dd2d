import { describe, expect, it } from "vitest";
import { buildRequirementGraph } from "../requirement-graph";
import { buildSpecification, enforceSpecification, traceSpecification } from "../specification";

const prompt = `Crie um site para a Barbearia Nova Era em São Paulo.
Serviços: corte R$50, barba R$35. WhatsApp 11999998888.
Seções: inicio, servicos, galeria, contato.
NÃO inclua depoimentos.`;

const html = `<html><body>
<nav><ul><li><a href="#servicos">Serviços</a></li><li><a href="#testimonials">Depoimentos</a></li></ul></nav>
<section data-section="hero"><h1>Barbearia Nova Era</h1></section>
<section data-section="services"><h2>Serviços</h2><ul><li>corte R$50</li><li>barba R$35</li></ul></section>
<section data-section="testimonials"><h2>Depoimentos</h2><blockquote>Ótimo</blockquote></section>
<section data-section="gallery"><h2>Galeria</h2></section>
<footer data-section="footer"><a href="https://wa.me/5511999998888">WhatsApp</a></footer>
</body></html>`;

describe("PROHIBITION_ENFORCEMENT", () => {
  const spec = buildSpecification(buildRequirementGraph(prompt));

  it("plano nunca inclui seção proibida", () => {
    expect(spec.plan).not.toContain("testimonials");
  });

  it("estrutura proibida presente é detectada", () => {
    const trace = traceSpecification(spec, html);
    expect(trace.missingRequired.some((i) => i.type === "PROHIBITION")).toBe(true);
  });

  it("autocorreção remove a seção proibida e o link de navegação, sem bloquear entrega", () => {
    const out = enforceSpecification(html, spec, "test");
    expect(out.html).not.toMatch(/data-section="testimonials"/);
    expect(out.html).not.toMatch(/href="#testimonials"/);
    expect(out.trace.missingRequired.filter((i) => i.type === "PROHIBITION")).toHaveLength(0);
    expect(out.blocked).toBe(false);
  });

  it("remove também variantes qualificadas criadas pelo renderer", () => {
    const qualified = html
      .replaceAll('testimonials"', 'testimonials-preserved"')
      .replaceAll('#testimonials"', '#testimonials-preserved"');
    const before = traceSpecification(spec, qualified);
    expect(before.missingRequired.some((i) => i.type === "PROHIBITION")).toBe(true);

    const out = enforceSpecification(qualified, spec, "test-qualified");
    expect(out.html).not.toMatch(/data-section="testimonials(?:[-_:][^"]+)?"/);
    expect(out.html).not.toMatch(/href="#testimonials(?:[-_:][^"]+)?"/);
    expect(out.trace.missingRequired.filter((i) => i.type === "PROHIBITION")).toHaveLength(0);
    expect(out.blocked).toBe(false);
  });
});
