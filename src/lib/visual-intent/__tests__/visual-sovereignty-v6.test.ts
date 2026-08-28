import { describe, expect, it } from "vitest";
import { extractVisualConstraints } from "../visual-constraints";
import { interpretPrompt } from "../prompt-interpreter";
import { runCreativeDirector } from "../creative-director-engine";
import { buildExperienceArchitecture } from "../structural-generation-engine";
import { buildProjectDesignTokens, tokensToProjectCss } from "../../design-tokens/project-design-tokens";
import { auditDesignTokenFidelity } from "../../design-tokens/design-token-fidelity-gate";
import { repairVisualViolations } from "../../design-tokens/visual-repair";

function tokensFor(prompt: string, seed = "seed-v6") {
  const intent = interpretPrompt(prompt);
  const direction = runCreativeDirector(intent, seed);
  return {
    intent,
    direction,
    tokens: buildProjectDesignTokens({ direction, constraints: intent.visualConstraints, seed }),
  };
}

describe("V6 — constraints multilíngues (sombra, sangria, formas)", () => {
  it("extrai proibição de sombra em pt/en/es", () => {
    for (const p of ["site sem sombras", "landing with no shadows", "web sin sombras"]) {
      const c = extractVisualConstraints(p);
      expect(c.shadow.forbidden).toContain("shadow");
    }
  });

  it("extrai full-bleed em pt/en/es", () => {
    for (const p of ["layout sem margens, de borda a borda", "full bleed edge to edge layout", "diseño a sangrado sin margenes"]) {
      const c = extractVisualConstraints(p);
      expect(c.container.required).toContain("full-bleed");
    }
  });

  it("sin bordes redondeados vira proibição de rounded e pill", () => {
    const c = extractVisualConstraints("componentes sin bordes redondeados");
    expect(c.shape.forbidden).toEqual(expect.arrayContaining(["rounded", "pill"]));
  });
});

describe("V6 — tokens executáveis", () => {
  it("sombra proibida zera a estratégia de sombra e o CSS", () => {
    const { tokens } = tokensFor("site premium para clinica, sem sombras");
    expect(tokens.shape.shadowStrategy).toBe("none");
    expect(tokensToProjectCss(tokens)).toContain("--nx-shadow:none");
  });

  it("full-bleed exigido produz container edge-to-edge", () => {
    const { tokens } = tokensFor("site de fotografia full bleed, de borda a borda");
    expect(tokens.layout.bleed).toBe(true);
    expect(tokens.layout.container).toBe("edge-to-edge");
  });

  it("assimetria exigida muda o eixo compositivo", () => {
    const { tokens } = tokensFor("layout assimetrico e denso para estudio de design");
    expect(tokens.composition.axis).toBe("asymmetric");
  });
});

describe("V6 — default intelligence semântica", () => {
  it("prompts genéricos de nichos diferentes divergem em várias dimensões", () => {
    const prompts = [
      "crie um site para minha barbearia",
      "crie um site para minha padaria",
      "crie um site para meu escritorio de advocacia",
      "crie um site para minha academia",
      "crie um site para minha clinica veterinaria",
    ];
    const rows = prompts.map((p) => {
      const { tokens } = tokensFor(p, "seed-generic");
      return [
        tokens.layout.container,
        tokens.layout.density,
        tokens.layout.gridStrategy,
        tokens.typography.displayFamily,
        tokens.typography.bodyFamily,
        tokens.composition.heroComposition,
        tokens.composition.sectionComposition,
        tokens.shape.shadowStrategy,
      ].join("|");
    });
    expect(new Set(rows).size).toBeGreaterThanOrEqual(4);
  });

  it("fingerprints de prompts genéricos não colapsam", () => {
    const a = tokensFor("crie um site para minha barbearia", "s").tokens.fingerprint;
    const b = tokensFor("crie um site para minha padaria", "s").tokens.fingerprint;
    expect(a).not.toBe(b);
  });
});

describe("V6 — guarda de abertura", () => {
  it("não abre em editorial quando composição editorial é proibida", () => {
    const intent = interpretPrompt("site editorial sem layout editorial, nada de composicao editorial");
    const direction = runCreativeDirector(intent, "s1");
    const arch = buildExperienceArchitecture(intent, direction, "s1");
    if (intent.visualConstraints.composition.forbidden.includes("editorial")) {
      expect(arch.opening).not.toBe("editorial");
    }
  });
});

describe("V6 — gate bloqueante e reparo", () => {
  it("detecta e repara sombra proibida no HTML final", () => {
    const { intent, tokens } = tokensFor("site minimalista sem sombras");
    const html = `<html><body><style>.card{box-shadow:0 10px 30px rgba(0,0,0,.2)}</style><div class="card">x</div></body></html>`;
    const before = auditDesignTokenFidelity(html, tokens, intent.visualConstraints);
    expect(before.violations.map((v) => v.code)).toContain("CONSTRAINT_SHADOW_CSS");
    const fixed = repairVisualViolations(html, before.violations, tokens, intent.visualConstraints);
    expect(fixed.applied).toContain("CONSTRAINT_SHADOW");
    expect(fixed.html).toContain("box-shadow:none");
  });

  it("gate reporta full-bleed exigido não aplicado", () => {
    const { intent, tokens } = tokensFor("site full bleed de borda a borda");
    const broken = { ...tokens, layout: { ...tokens.layout, bleed: false, container: "standard" as const } };
    const report = auditDesignTokenFidelity("<html><body></body></html>", broken, intent.visualConstraints);
    expect(report.violations.map((v) => v.code)).toContain("CONSTRAINT_FULL_BLEED");
  });
});
