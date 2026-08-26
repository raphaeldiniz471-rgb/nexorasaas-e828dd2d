import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { deriveSiteCopy } from "../contextual-copy.server";
import {
  computeSemanticTokens,
  extractCopySignals,
  combinedSimilarity,
  tagSemantic,
  withSemanticTokens,
} from "../visual-intent/semantic-fingerprint";

const P1 = `Quero um site para a clínica Vita Odonto.
Oferta: tratamento ortodôntico com alinhadores transparentes
Público: adultos que trabalham e não podem usar aparelho metálico
Objetivo: aumentar agendamentos de avaliação
Diferenciais: atendimento noturno, plano de acompanhamento digital
Preço: avaliação gratuita, tratamento a partir de 12x
Contato: WhatsApp 21 99999-0000`;

const P2 = `Site da Odonto Sorriso Norte, foco em odontopediatria.
Oferta: consultas e prevenção para crianças de 2 a 12 anos
Público: pais de primeira viagem no bairro
Objetivo: explicar como funciona a primeira consulta sem medo
Diferenciais: sala lúdica, profissionais especializados em manejo infantil`;

describe("copy contextual (sem bancos de frases por nicho)", () => {
  it("não usa banco de frases: prompts diferentes do mesmo nicho geram copy diferente", () => {
    const a = deriveSiteCopy({ brand: "Vita Odonto", prompt: P1, niche: "odontologia" });
    const b = deriveSiteCopy({ brand: "Sorriso Norte", prompt: P2, niche: "odontologia" });
    expect(a.headline).not.toBe(b.headline);
    expect(a.lead).not.toBe(b.lead);
    expect(a.ctaTitle).not.toBe(b.ctaTitle);
  });

  it("é determinística para o mesmo prompt (consistência preservada)", () => {
    const a = deriveSiteCopy({ brand: "Vita Odonto", prompt: P1 });
    const b = deriveSiteCopy({ brand: "Vita Odonto", prompt: P1 });
    expect(a).toEqual(b);
  });

  it("nunca inventa prova social quando o prompt não traz", () => {
    const c = deriveSiteCopy({ brand: "Sorriso Norte", prompt: P2 });
    expect(c.proofIsMissing).toBe(true);
    expect(c.providedProof).toHaveLength(0);
    const all = JSON.stringify(c);
    expect(all).not.toMatch(/\+?\d[\d.,]*\s*(clientes|projetos|atendimentos)/i);
    expect(all).not.toMatch(/\d+%\s*(de\s*)?satisfa/i);
  });

  it("não fabrica FAQ sem informação real", () => {
    const semDados = deriveSiteCopy({ brand: "Marca X", prompt: "quero um site bonito" });
    expect(semDados.faq).toHaveLength(0);
    const comDados = deriveSiteCopy({ brand: "Vita Odonto", prompt: P1 });
    expect(comDados.faq.length).toBeGreaterThan(0);
  });

  it("CTA reflete a ação real do negócio", () => {
    const agenda = deriveSiteCopy({ brand: "Vita", prompt: "Objetivo: aumentar agendamentos de avaliação\nContato: whatsapp" });
    expect(agenda.ctaLabel.length).toBeGreaterThan(2);
    const loja = deriveSiteCopy({ brand: "Loja", prompt: "Oferta: venda de produtos artesanais, pedido online" });
    expect(loja.ctaLabel).not.toBe(agenda.ctaLabel);
  });
});

describe("fingerprint semântico", () => {
  const html = (h1: string, cta: string) =>
    `<html><body><h1>${h1}</h1><p>Texto de apoio sobre ${h1} para o público informado.</p><h2>Serviços</h2><a class="btn">${cta}</a></body></html>`;

  it("extrai headline, headings e CTAs do HTML", () => {
    const s = extractCopySignals(html("Alinhadores invisíveis", "Agendar avaliação"));
    expect(s.headline).toContain("Alinhadores");
    expect(s.ctas.join(" ")).toContain("Agendar");
  });

  it("detecta repetição de copy mesmo com estrutura diferente", () => {
    const a = { tokens: tagSemantic(computeSemanticTokens(extractCopySignals(html("Alinhadores invisíveis", "Agendar avaliação")))) };
    const b = { tokens: tagSemantic(computeSemanticTokens(extractCopySignals(html("Alinhadores invisíveis", "Agendar avaliação")))) };
    expect(combinedSimilarity(a, b)).toBeGreaterThan(0.8);
  });

  it("copy distinta reduz a similaridade", () => {
    const a = { tokens: tagSemantic(computeSemanticTokens(extractCopySignals(html("Alinhadores invisíveis para adultos", "Agendar avaliação")))) };
    const b = { tokens: tagSemantic(computeSemanticTokens(extractCopySignals(html("Primeira consulta infantil sem medo", "Falar no WhatsApp")))) };
    expect(combinedSimilarity(a, b)).toBeLessThan(0.6);
  });

  it("withSemanticTokens reescreve hash e injeta tokens de copy", () => {
    const base = { hash: "abc", tokens: ["shape:sections3"] };
    const out = withSemanticTokens(base, html("Alinhadores invisíveis", "Agendar"));
    expect(out.hash).not.toBe("abc");
    expect(out.tokens.some((t) => t.startsWith("sem:"))).toBe(true);
    expect(out.tokens).toContain("shape:sections3");
  });
});

describe("contratos anti-template do pipeline", () => {
  const read = (p: string) => readFileSync(p, "utf8");

  it("system prompt não impõe sequência canônica nem métrica de exemplo", () => {
    const src = read("src/lib/ai-builder.functions.ts");
    const start = src.indexOf("const SYSTEM_PROMPT");
    const prompt = src.slice(start, src.indexOf("const FREE_BADGE"));
    expect(prompt).not.toMatch(/\+2\.?847/);
    expect(prompt).not.toMatch(/94%\s*de satisfa/i);
    expect(prompt).toMatch(/NÃO existe sequência obrigatória/i);
    expect(prompt).toMatch(/PROIBIDO INVENTAR DADO/i);
    expect(prompt).toMatch(/DIRETIVA DE COMPOSIÇÃO/i);
  });

  it("banco de frases por nicho foi eliminado", () => {
    const src = read("src/lib/ai-builder.functions.ts");
    expect(src).not.toContain("NICHE_COPY");
    expect(src).not.toContain("buildLocalBuilderHtml");
    const fb = read("src/lib/website-semantic-fallback.server.ts");
    expect(fb).toContain("deriveSiteCopy");
    expect(fb).not.toMatch(/const VOCAB\b/);
  });

  it("gerador de depoimentos fictícios não existe mais", () => {
    expect(() => read("src/lib/testimonials-generator.ts")).toThrow();
  });

  it("anti-repetição tem escopo global por nicho", () => {
    const store = read("src/lib/visual-intent/visual-intent-store.server.ts");
    expect(store).toMatch(/globalLimit/);
    expect(store).toMatch(/\.eq\("niche", s\.niche\)/);
    const builder = read("src/lib/ai-builder.functions.ts");
    expect(builder).toMatch(/loadPriorFingerprints\(\{[\s\S]*niche:/);
  });
});
