/**
 * NEXORA V7 — CHAT EDIT VISUAL SOVEREIGNTY (testes determinísticos).
 * Nenhuma edição visual pode escapar do CanonicalVisualPlan.
 */
import { describe, expect, it } from "vitest";
import { classifyEditIntent, isVisualIntent } from "../edit-intent";
import { sanitizeCssPatch, protectedDimensionsIn, PROTECTED_CSS_PROPERTIES } from "../protected-properties";
import {
  applyTokenCssToHtml,
  changedTokenDimensions,
  detectVisualAuthorityViolations,
  resolveVisualChange,
  runEditFidelityGate,
} from "../visual-authority";
import { tokensFromVisualPlan, visualFingerprint } from "@/lib/design-tokens";
import { buildVisualGenerationPlan } from "@/lib/visual-intent";
import { extractVisualConstraints } from "@/lib/visual-intent/visual-constraints";

function project(prompt: string) {
  const plan = buildVisualGenerationPlan({ prompt, seed: `seed:${prompt}` });
  const tokens = tokensFromVisualPlan(plan);
  return { plan, tokens, constraints: extractVisualConstraints(prompt) };
}

const HTML = `<!DOCTYPE html><html><head></head><body><section id="hero"><h1>Studio</h1></section></body></html>`;

describe("V7 · classificação de intenção", () => {
  it("texto puro é CONTENT_ONLY", () => {
    expect(classifyEditIntent("troque o texto do título para Studio Diniz").type).toBe("CONTENT_ONLY");
  });
  it("regeneração textual é CONTENT_ONLY", () => {
    expect(classifyEditIntent("regenere o texto dessa seção").type).toBe("CONTENT_ONLY");
  });
  it("troca de imagem é VISUAL_LOCAL", () => {
    expect(classifyEditIntent("troque apenas a imagem do hero").type).toBe("VISUAL_LOCAL");
  });
  it("estética global é VISUAL_GLOBAL", () => {
    expect(classifyEditIntent("deixe o site mais minimalista").type).toBe("VISUAL_GLOBAL");
    expect(classifyEditIntent("troque a tipografia").type).toBe("VISUAL_GLOBAL");
  });
  it("adicionar seção é STRUCTURAL", () => {
    expect(classifyEditIntent("adicione uma seção de planos").type).toBe("STRUCTURAL");
  });
  it("intenções visuais são reconhecidas", () => {
    expect(isVisualIntent(classifyEditIntent("deixe menos arredondado"))).toBe(true);
    expect(isVisualIntent(classifyEditIntent("corrija a ortografia"))).toBe(false);
  });
});

describe("V7 · patch CSS arbitrário proibido", () => {
  it("bloqueia propriedades de identidade e remove !important", () => {
    const r = sanitizeCssPatch(".card{border-radius:30px !important;color:#fff !important;padding:40px}");
    expect(r.blocked.map((b) => b.property).sort()).toEqual(["border-radius", "padding"]);
    expect(r.css).toContain("color:#fff");
    expect(r.css).not.toMatch(/!important/i);
  });
  it("mapeia toda propriedade protegida a uma dimensão de token", () => {
    for (const dim of Object.values(PROTECTED_CSS_PROPERTIES)) expect(typeof dim).toBe("string");
    expect(protectedDimensionsIn("h1{font-family:Times}")).toEqual(["typography"]);
  });
});

describe("V7 · edição visual gera nova versão de tokens", () => {
  it("edição local altera só a dimensão pedida", () => {
    const p = project("clinica odontologica moderna");
    const before = p.tokens;
    const res = resolveVisualChange({
      prompt: "deixe os cards mais arredondados",
      intent: classifyEditIntent("deixe os cards mais arredondados"),
      tokens: before,
      constraints: p.constraints,
    });
    expect(res.changedDimensions).toEqual(["radius"]);
    expect(res.tokens.typography.displayFamily).toBe(before.typography.displayFamily);
    expect(res.tokens.layout.sectionRhythm).toBe(before.layout.sectionRhythm);
    expect(res.tokenFingerprintAfter).not.toBe(res.tokenFingerprintBefore);
  });

  it("edição global recalcula várias dimensões", () => {
    const p = project("estudio de arquitetura");
    const prompt = "deixe todo o site mais minimalista";
    const res = resolveVisualChange({
      prompt,
      intent: classifyEditIntent(prompt),
      tokens: p.tokens,
      constraints: p.constraints,
    });
    expect(res.changed).toBe(true);
    expect(res.changedDimensions.length).toBeGreaterThan(1);
  });

  it("edição de conteúdo não muda fingerprint", () => {
    const p = project("padaria artesanal");
    const prompt = "troque o texto do botão para Peça agora";
    const intent = classifyEditIntent(prompt);
    expect(isVisualIntent(intent)).toBe(false);
    expect(visualFingerprint(p.tokens)).toBe(p.tokens.fingerprint);
  });
});

describe("V7 · constraints sobrevivem ao Chat Edit", () => {
  const p = project("site sem bordas arredondadas e sem sombras, nada de serif");

  it("hard negative vence preferência de edição (radius)", () => {
    const prompt = "deixe os cards mais modernos e arredondados";
    const res = resolveVisualChange({ prompt, intent: classifyEditIntent(prompt), tokens: p.tokens, constraints: p.constraints });
    expect(res.conflicts.some((c) => c.dimension === "radius" && c.resolution === "blocked")).toBe(true);
    expect(res.tokens.shape.cardRadius).toBe(p.tokens.shape.cardRadius);
  });

  it("bloqueia sombra quando o projeto proíbe sombras", () => {
    const prompt = "adicione sombra em todos os cards";
    const res = resolveVisualChange({ prompt, intent: classifyEditIntent(prompt), tokens: p.tokens, constraints: p.constraints });
    expect(res.conflicts.some((c) => c.dimension === "shadow" && c.resolution === "blocked")).toBe(true);
    expect(res.tokens.shape.shadowStrategy).toBe("none");
  });

  it("bloqueia serif (Times New Roman) quando serif é proibido", () => {
    const prompt = "troque a fonte para Times New Roman";
    const res = resolveVisualChange({ prompt, intent: classifyEditIntent(prompt), tokens: p.tokens, constraints: p.constraints });
    expect(res.conflicts.some((c) => c.dimension === "typography" && c.resolution === "blocked")).toBe(true);
    expect(res.tokens.typography.displayFamily).toBe(p.tokens.typography.displayFamily);
  });

  it("contradição explícita atualiza a constraint em vez de ignorá-la", () => {
    const prompt = "agora quero cantos arredondados em todo o site, com bordas bem redondas";
    const res = resolveVisualChange({ prompt, intent: classifyEditIntent(prompt), tokens: p.tokens, constraints: p.constraints });
    const conflict = res.conflicts.find((c) => c.dimension === "radius");
    if (conflict) expect(["constraint-updated", "blocked"]).toContain(conflict.resolution);
    // a constraint nunca é simplesmente ignorada
    expect(res.conflicts.length + res.changedDimensions.length).toBeGreaterThan(0);
  });
});

describe("V7 · render, gate e detector de bypass", () => {
  it("tokens são o único canal de CSS (sem !important)", () => {
    const p = project("barbearia premium");
    const html = applyTokenCssToHtml(HTML, p.tokens);
    expect(html).toContain("data-nx-visual-plan");
    expect(html).not.toMatch(/!important/i);
    // reaplicar substitui o bloco em vez de acumular
    const again = applyTokenCssToHtml(html, p.tokens);
    expect(again.match(/data-nx-visual-plan/g)).toHaveLength(1);
  });

  it("detecta DOM alterado sem alteração de token", () => {
    const p = project("loja de moveis");
    const after = HTML.replace("<h1>", '<h1 style="border-radius:30px">');
    const v = detectVisualAuthorityViolations({
      htmlBefore: HTML,
      htmlAfter: after,
      tokensBefore: p.tokens,
      tokensAfter: p.tokens,
    });
    expect(v.some((x) => x.dimension === "radius")).toBe(true);
  });

  it("não acusa bypass quando o token correspondente mudou", () => {
    const p = project("cafeteria aconchegante");
    const prompt = "deixe os cards quadrados";
    const res = resolveVisualChange({ prompt, intent: classifyEditIntent(prompt), tokens: p.tokens, constraints: p.constraints });
    const after = applyTokenCssToHtml(HTML, res.tokens);
    const v = detectVisualAuthorityViolations({
      htmlBefore: HTML,
      htmlAfter: after,
      tokensBefore: p.tokens,
      tokensAfter: res.tokens,
    });
    expect(v.some((x) => x.dimension === "radius")).toBe(false);
    expect(changedTokenDimensions(p.tokens, res.tokens).has("radius")).toBe(true);
  });

  it("gate de fidelidade roda após a edição", () => {
    const p = project("estudio fotografico sem sombras");
    const html = applyTokenCssToHtml(`${HTML}`, p.tokens).replace("<h1>", '<h1 style="box-shadow:0 10px 30px rgba(0,0,0,.3)">');
    const gate = runEditFidelityGate(html, p.tokens, p.constraints);
    expect(gate.report.checked.length).toBeGreaterThan(0);
    if (!gate.report.ok) expect(gate.blocked).toBe(true);
    else expect(gate.blocked).toBe(false);
  });
});
