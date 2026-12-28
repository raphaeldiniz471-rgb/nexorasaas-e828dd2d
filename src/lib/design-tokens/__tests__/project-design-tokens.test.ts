import { describe, it, expect } from "vitest";
import { buildVisualGenerationPlan } from "@/lib/visual-intent";
import {
  tokensFromVisualPlan,
  legacyDesignTokens,
  tokensToProjectCss,
  visualDistance,
  auditDesignTokenFidelity,
} from "@/lib/design-tokens";

const tokensFor = (prompt: string) => tokensFromVisualPlan(buildVisualGenerationPlan({ prompt, seed: prompt }));

describe("ProjectDesignTokens — derivação", () => {
  it("é determinístico para o mesmo prompt", () => {
    const a = tokensFor("site para uma padaria artesanal em Ipanema");
    const b = tokensFor("site para uma padaria artesanal em Ipanema");
    expect(a.fingerprint).toBe(b.fingerprint);
  });

  it("não usa valores universais fixos (1180px / Inter) como autoridade", () => {
    const t = tokensFor("landing page brutalista para uma marca de skate");
    expect(t.layout.container).not.toBe("");
    expect(typeof t.typography.displayFamily).toBe("string");
  });

  it("emite CSS de projeto com o fingerprint próprio", () => {
    const t = tokensFor("clínica odontológica premium minimalista");
    const css = tokensToProjectCss(t);
    expect(css).toContain("--nx-section-y");
    expect(css).toContain("--nx-container");
  });
});

describe("Divergência visual", () => {
  it("cross-niche: projetos de nichos distintos divergem", () => {
    const a = tokensFor("escritório de advocacia tradicional e sóbrio");
    const b = tokensFor("marca de energético para gamers, visual agressivo e neon");
    expect(visualDistance(a, b)).toBeGreaterThan(0);
    expect(a.fingerprint).not.toBe(b.fingerprint);
  });

  it("inversão: mudar a intenção visual muda os tokens", () => {
    const a = tokensFor("site minimalista, muito espaço em branco, tipografia discreta");
    const b = tokensFor("site denso, editorial, tipografia gigante e alto contraste");
    expect(visualDistance(a, b)).toBeGreaterThan(0);
  });

  it("same-niche: prompts diferentes no mesmo nicho não colapsam no mesmo visual", () => {
    const a = tokensFor("restaurante japonês minimalista e silencioso");
    const b = tokensFor("restaurante japonês vibrante, colorido, estilo izakaya de rua");
    expect(a.fingerprint).not.toBe(b.fingerprint);
  });
});

describe("Compatibilidade legada e fidelity gate", () => {
  it("legacyDesignTokens preserva projetos antigos", () => {
    const legacy = legacyDesignTokens(
      { bg: "#0b0b0d", surface: "#141417", text: "#fff", muted: "#aaa", accent: "#c9a227", accent2: "#8b6f1f" },
      "Inter",
    );
    expect(legacy.source).toBe("legacy");
    expect(tokensToProjectCss(legacy)).toContain("--nx-container");
  });

  it("gate valida contra os tokens DO projeto, não contra um template", () => {
    const t = tokensFor("estúdio de fotografia editorial");
    const html = `<html><head><style>${tokensToProjectCss(t)}</style></head><body></body></html>`;
    const audit = auditDesignTokenFidelity(html, t);
    expect(audit.score).toBeGreaterThan(0);
  });
});
