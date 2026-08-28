import { describe, expect, it } from "vitest";
import {
  assertCanonicalContext,
  auditVisualCompliance,
  requireCanonicalContext,
  CanonicalContextMissingError,
} from "../visual-compliance.server";
import { resolveCanonicalVisualPlan, canonicalGenerationId } from "../visual-intent/visual-generation-plan";
import { tokensToProjectCss } from "../design-tokens";
import { computeDiversityMetrics } from "../architecture-director/diversity-metrics";

function artifact(prompt: string, id: string) {
  const canonical = resolveCanonicalVisualPlan(
    { generationId: canonicalGenerationId("test", id), prompt, seed: id },
    "v8-test",
  );
  const tokens = canonical.tokens;
  const html = `<!DOCTYPE html><html><head><style>${tokensToProjectCss(tokens)}</style></head><body data-nx-tokens-root>
  <section data-kind="hero" data-purpose="conversion"><div><h1>${prompt.slice(0, 20)}</h1><p>x</p></div></section>
  <section data-kind="features" data-purpose="value"><div><h2>a</h2></div></section>
  </body></html>`;
  return { canonical, tokens, html };
}

describe("V8 — contexto canônico obrigatório", () => {
  it("detecta contexto incompleto", () => {
    const r = assertCanonicalContext({ planId: "p", tokens: {} });
    expect(r.ok).toBe(false);
    expect(r.missing).toContain("blueprint");
  });

  it("lança erro controlado (nunca default visual)", () => {
    expect(() => requireCanonicalContext({})).toThrow(CanonicalContextMissingError);
    try {
      requireCanonicalContext({});
    } catch (e) {
      expect((e as CanonicalContextMissingError).code).toBe("CANONICAL_CONTEXT_MISSING");
    }
  });
});

describe("V8 — compliance do artefato", () => {
  it("aceita artefato materializado a partir dos tokens canônicos", () => {
    const { tokens, html } = artifact("landing para estúdio de tatuagem underground", "a1");
    const rep = auditVisualCompliance({ html, tokens, tokenFingerprint: tokens.fingerprint });
    expect(rep.authorities).toContain("canonical-visual-plan/tokens");
    expect(rep.findings.filter((f) => f.code === "TOKEN_CSS_MISSING")).toHaveLength(0);
  });

  it("acusa ausência das variáveis de token", () => {
    const { tokens } = artifact("site de advocacia tributária", "a2");
    const rep = auditVisualCompliance({ html: "<html><body><h1>x</h1></body></html>", tokens });
    expect(rep.ok).toBe(false);
    expect(rep.findings.map((f) => f.code)).toContain("TOKEN_CSS_MISSING");
  });

  it("acusa !important artístico como bypass do renderer", () => {
    const { tokens, html } = artifact("clínica odontológica premium", "a3");
    const rep = auditVisualCompliance({
      html: html.replace("</head>", "<style>h1{font-size:80px!important}</style></head>"),
      tokens,
    });
    expect(rep.unauthorizedAuthorities).toContain("IMPORTANT_OVERRIDE");
  });

  it("acusa fonte legada Inter sem autoridade do plano", () => {
    const { tokens, html } = artifact("marketplace de peças automotivas", "a4");
    if (/inter/i.test(tokens.typography.displayFamily)) return;
    const rep = auditVisualCompliance({
      html: html.replace("</head>", "<style>body{font-family:'Inter'}</style></head>"),
      tokens,
    });
    expect(rep.findings.map((f) => f.code)).toContain("LEGACY_DEFAULT_FONT");
  });

  it("acusa divergência de fingerprint plano↔tokens", () => {
    const { tokens, html } = artifact("padaria artesanal de bairro", "a5");
    const rep = auditVisualCompliance({ html, tokens, tokenFingerprint: "outro" });
    expect(rep.findings.map((f) => f.code)).toContain("TOKEN_FINGERPRINT_MISMATCH");
  });

  it("acusa seções do blueprint ausentes no DOM", () => {
    const { tokens, html } = artifact("escola de música infantil", "a6");
    const rep = auditVisualCompliance({ html, tokens, blueprintKinds: ["hero", "features", "pricing"] });
    expect(rep.findings.map((f) => f.code)).toContain("BLUEPRINT_SECTION_MISSING");
  });
});

describe("V8 — métricas de diversidade (sem número inventado)", () => {
  it("retorna NOT_MEASURED sem amostra suficiente", () => {
    const m = computeDiversityMetrics([{ label: "a", visualFingerprint: "x" }]);
    expect(m.visualDiversityScore).toBe("NOT_MEASURED");
    expect(m.constraintComplianceScore).toBe("NOT_MEASURED");
  });

  it("mede diversidade real entre projetos diferentes", () => {
    const a = artifact("hamburgueria street food com estética brutalista", "d1");
    const b = artifact("consultoria financeira sóbria e editorial", "d2");
    const m = computeDiversityMetrics([
      { label: "a", visualFingerprint: a.tokens.fingerprint, constraintViolations: 0 },
      { label: "b", visualFingerprint: b.tokens.fingerprint, constraintViolations: 0 },
    ]);
    expect(m.samples).toBe(2);
    expect(m.visualDiversityScore).toBe(1);
    expect(m.constraintComplianceScore).toBe(1);
  });

  it("registra duplicatas como evidência", () => {
    const m = computeDiversityMetrics([
      { label: "a", visualFingerprint: "same" },
      { label: "b", visualFingerprint: "same" },
    ]);
    expect(m.duplicates.length).toBeGreaterThan(0);
    expect(m.visualDiversityScore).toBeLessThan(1);
  });
});
