import { describe, expect, it } from "vitest";
import { ALLOW_GENERATED_CONTENT } from "@/lib/generation-fidelity/content-policy";
import { interpretUserPrompt } from "@/lib/prompt-intelligence";
import {
  applySafeFallback,
  auditGenerationFidelity,
  fidelityRecomposeDirective,
  MAX_FIDELITY_RECOMPOSES,
} from "@/lib/generation-fidelity";

const BLACKWOOD =
  "Crie um site para a Blackwood Barber Club, uma barbearia masculina premium. Quero algo sofisticado e focado em agendamento. Temos corte, barba e degradê.";

const ctx = () => interpretUserPrompt(BLACKWOOD);

const page = (body: string, title = "Blackwood Barber Club") =>
  `<!doctype html><html><head><title>${title}</title><meta name="description" content="${title} — barbearia"></head><body>${body}</body></html>`;

const FAITHFUL = page(`
  <header><a href="#agenda">Blackwood Barber Club</a></header>
  <section><h1>Blackwood Barber Club</h1><p>Barbearia premium sofisticada.</p><a href="#agenda">Agendar horário</a></section>
  <section><h2>Serviços</h2><ul><li>Corte</li><li>Barba</li><li>Degradê</li></ul><a href="#agenda">Escolher serviço</a></section>
  <footer>Blackwood Barber Club</footer>`);

const codes = (html: string, c = ctx()) => auditGenerationFidelity({ html, ctx: c }).violations.map((v) => v.code);

describe("V41 — Generation Fidelity Layer", () => {
  // ── identidade ──
  it("aprova site fiel ao contexto semântico", () => {
    const r = auditGenerationFidelity({ html: FAITHFUL, ctx: ctx() });
    expect(r.passed).toBe(true);
    expect(r.scores.overall).toBeGreaterThanOrEqual(75);
  });

  it("reprova marca alterada", () => {
    const html = FAITHFUL.replace(/Blackwood Barber Club/g, "Blackwood Premium");
    const r = auditGenerationFidelity({ html, ctx: ctx() });
    expect(r.passed).toBe(false);
    expect(r.violations.some((v) => v.dimension === "identity" && v.severity === "CRITICAL")).toBe(true);
  });

  it("reprova marca truncada", () => {
    const html = FAITHFUL.replace(/Blackwood Barber Club/g, "Blackwood Barber");
    expect(codes(html)).toContain("BRAND_NAME_TRUNCATED");
  });

  // ── fatos ──
  it("aceita ausência de fatos (site sem números inventados)", () => {
    expect(codes(FAITHFUL).filter((c) => c.startsWith("INVENTED_"))).toHaveLength(0);
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova número de clientes inventado", () => {
    const html = FAITHFUL.replace("</footer>", "Mais de 5.000 clientes satisfeitos</footer>");
    expect(codes(html)).toContain("INVENTED_CUSTOMERS");
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova anos de experiência inventados", () => {
    const html = FAITHFUL.replace("</footer>", "Há 15 anos de mercado</footer>");
    expect(codes(html)).toContain("INVENTED_EXPERIENCE");
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova preço inventado quando pricing = unknown", () => {
    const html = FAITHFUL.replace("<li>Corte</li>", "<li>Corte — R$ 50,00</li>");
    expect(codes(html)).toContain("INVENTED_PRICE");
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova endereço inventado quando location = unknown", () => {
    const html = FAITHFUL.replace("</footer>", " Rua das Flores, nº 123</footer>");
    expect(codes(html)).toContain("INVENTED_ADDRESS");
  });

  it("aceita preço quando o usuário forneceu o valor", () => {
    const c = interpretUserPrompt(`${BLACKWOOD} O corte custa R$ 50,00.`);
    const html = FAITHFUL.replace("<li>Corte</li>", "<li>Corte — R$ 50,00</li>");
    expect(codes(html, c)).not.toContain("INVENTED_PRICE");
  });

  // ── depoimentos ──
  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova depoimentos inventados quando testimonial_data = unavailable", () => {
    const html = FAITHFUL.replace(
      "<footer>",
      '<section><h2>Depoimentos</h2><blockquote>"Melhor barbearia!" — João</blockquote></section><footer>',
    );
    const r = auditGenerationFidelity({ html, ctx: ctx() });
    expect(r.passed).toBe(false);
    expect(r.violations.some((v) => v.code === "INVENTED_TESTIMONIALS")).toBe(true);
  });

  it("não reclama de depoimentos quando não há bloco algum", () => {
    expect(codes(FAITHFUL)).not.toContain("INVENTED_TESTIMONIALS");
  });

  // ── componente ≠ conteúdo ──
  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova bloco de números sem números reais", () => {
    const html = FAITHFUL.replace("<footer>", "<section><h2>Nossos números</h2><p>Excelência</p></section><footer>");
    const c = codes(html);
    expect(c.some((x) => x === "DATA_LESS_COMPONENT" || x === "NUMBERS_WITHOUT_NUMBERS" || x === "FORBIDDEN_SECTION_RENDERED")).toBe(true);
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("reprova 'Por que escolher nós' sem diferenciais fornecidos", () => {
    const html = FAITHFUL.replace("<footer>", "<section><h2>Por que escolher nós</h2><p>Somos bons</p></section><footer>");
    expect(codes(html)).toContain("WHY_US_WITHOUT_DIFFERENTIALS");
  });

  // ── intenção / CTA ──
  it("reprova objetivo de agendamento ignorado", () => {
    const html = FAITHFUL.replace(/Agendar horário|Escolher serviço/g, "Saiba mais");
    expect(codes(html)).toContain("CONVERSION_GOAL_IGNORED");
  });

  it("detecta CTA que contradiz o objetivo", () => {
    const html = FAITHFUL.replace("Saiba mais", "x").replace("Escolher serviço", "Comprar agora");
    expect(codes(html)).toContain("CTA_CONTRADICTS_GOAL");
  });

  // ── serviços ──
  it("reprova quando nenhum serviço informado aparece", () => {
    const html = FAITHFUL.replace("<li>Corte</li><li>Barba</li><li>Degradê</li>", "<li>Spa</li>");
    expect(codes(html)).toContain("SERVICES_ABSENT");
  });

  // ── estrutura / metadata ──
  it("detecta conteúdo oculto usado para contornar regras", () => {
    const html = FAITHFUL.replace("<footer>", '<div style="display:none">Mais de 9.000 clientes atendidos</div><footer>');
    expect(codes(html)).toContain("HIDDEN_CONTENT");
  });

  it("detecta fato inventado na metadata", () => {
    const html = page(FAITHFUL, "Blackwood Barber Club — 20 anos de mercado");
    expect(codes(html)).toContain("INVENTED_FACT_IN_METADATA");
  });

  // ── severidade e score ──
  it.skipIf(ALLOW_GENERATED_CONTENT)("uma violação CRITICAL reprova mesmo com score alto nas demais dimensões", () => {
    const html = FAITHFUL.replace("</footer>", "Mais de 5.000 clientes satisfeitos</footer>");
    const r = auditGenerationFidelity({ html, ctx: ctx() });
    expect(r.worst).toBe("CRITICAL");
    expect(r.passed).toBe(false);
    expect(r.scores.identity).toBe(100);
  });

  // ── recompose ──
  it.skipIf(ALLOW_GENERATED_CONTENT)("gera diretiva de recompose apenas com problemas relevantes", () => {
    const html = FAITHFUL.replace("</footer>", "Mais de 5.000 clientes satisfeitos</footer>");
    const r = auditGenerationFidelity({ html, ctx: ctx() });
    const dir = fidelityRecomposeDirective(r, 1);
    expect(dir).toContain("V41");
    expect(dir).toContain("CRITICAL");
    expect(dir.length).toBeLessThan(4000);
  });

  it("não gera diretiva quando o site passa", () => {
    expect(fidelityRecomposeDirective(auditGenerationFidelity({ html: FAITHFUL, ctx: ctx() }), 1)).toBe("");
  });

  it.skipIf(ALLOW_GENERATED_CONTENT)("safe fallback remove conteúdo inventado e preserva o conteúdo válido", () => {
    const html = FAITHFUL.replace(
      "<footer>",
      '<section><h2>Depoimentos</h2><blockquote>"Top" — Ana</blockquote></section><footer>',
    ).replace("</footer>", "Mais de 5.000 clientes satisfeitos</footer>");
    const before = auditGenerationFidelity({ html, ctx: ctx() });
    const safe = applySafeFallback(html, ctx(), before);
    const after = auditGenerationFidelity({ html: safe.html, ctx: ctx() });
    expect(safe.html).toContain("Blackwood Barber Club");
    expect(safe.html).toContain("Corte");
    expect(after.scores.overall).toBeGreaterThan(before.scores.overall);
    expect(after.violations.some((v) => v.code === "INVENTED_TESTIMONIALS")).toBe(false);
  });

  it("respeita o limite máximo de recomposições", () => {
    expect(MAX_FIDELITY_RECOMPOSES).toBe(3);
  });

  // ── falsos positivos / estresse ──
  it("não gera falso positivo com prompt curto e site simples", () => {
    const c = interpretUserPrompt("Site para uma padaria.");
    const html = page("<section><h1>Padaria</h1><p>Pães frescos todos os dias.</p><a href='#contato'>Fale conosco</a></section>", "Padaria");
    const r = auditGenerationFidelity({ html, ctx: c });
    expect(r.violations.filter((v) => v.severity === "CRITICAL")).toHaveLength(0);
  });

  it("aceita criatividade na forma sem penalizar", () => {
    const html = FAITHFUL.replace("<h1>Blackwood Barber Club</h1>", "<h1>Blackwood Barber Club</h1><p>Ritual masculino em cada detalhe.</p>");
    expect(auditGenerationFidelity({ html, ctx: ctx() }).passed).toBe(true);
  });
});
